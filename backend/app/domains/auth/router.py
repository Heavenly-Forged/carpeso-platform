import uuid

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.core.security import create_access_token, create_refresh_token, decode_token
from app.domains.audit.service import record_audit_log
from app.domains.auth.schemas import (
    AuthTokenResponse,
    CustomerRegisterRequest,
    LoginRequest,
    UserProfileResponse,
)
from app.domains.auth.service import authenticate_user, register_customer, serialize_user_profile
from app.domains.users.models import Role, User

router = APIRouter(prefix="/auth", tags=["Authentication"])

REFRESH_COOKIE_NAME = "carpeso_refresh_token"


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=settings.ENVIRONMENT == "production",
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/api/v1/auth",
    )


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: CustomerRegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else None
    user = register_customer(db, payload, ip_address=client_ip)

    access_token = create_access_token(str(user.id), {"user_type": user.user_type})
    refresh_token = create_refresh_token(str(user.id))
    _set_refresh_cookie(response, refresh_token)

    return AuthTokenResponse(access_token=access_token, user=serialize_user_profile(user))


@router.post("/login", response_model=AuthTokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else None
    user = authenticate_user(db, payload.email, payload.password, ip_address=client_ip)

    access_token = create_access_token(str(user.id), {"user_type": user.user_type})
    refresh_token = create_refresh_token(str(user.id))
    _set_refresh_cookie(response, refresh_token)

    return AuthTokenResponse(access_token=access_token, user=serialize_user_profile(user))


@router.post("/refresh", response_model=AuthTokenResponse)
def refresh_session(
    response: Response,
    carpeso_refresh_token: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
):
    if not carpeso_refresh_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token missing")

    payload = decode_token(carpeso_refresh_token)
    if not payload or payload.get("type") != "refresh" or not payload.get("sub"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token")

    try:
        user_id = uuid.UUID(payload["sub"])
    except ValueError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token subject")

    user = (
        db.query(User)
        .options(joinedload(User.roles).joinedload(Role.permissions))
        .filter(User.id == user_id)
        .first()
    )
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account inactive or not found")

    new_access = create_access_token(str(user.id), {"user_type": user.user_type})
    new_refresh = create_refresh_token(str(user.id))
    _set_refresh_cookie(response, new_refresh)

    return AuthTokenResponse(access_token=new_access, user=serialize_user_profile(user))


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    carpeso_refresh_token: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
):
    actor_id = None
    if carpeso_refresh_token:
        payload = decode_token(carpeso_refresh_token)
        if payload and payload.get("sub"):
            try:
                actor_id = uuid.UUID(payload["sub"])
            except ValueError:
                pass

    client_ip = request.client.host if request.client else None
    record_audit_log(
        db,
        actor_id=actor_id,
        action="LOGOUT",
        entity_type="auth",
        entity_id=str(actor_id) if actor_id else None,
        ip_address=client_ip,
    )
    db.commit()

    response.delete_cookie(key=REFRESH_COOKIE_NAME, path="/api/v1/auth")
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=UserProfileResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return serialize_user_profile(current_user)


from pydantic import BaseModel, Field
from app.core.security import hash_password, verify_password
from app.domains.users.models import Customer


class ProfileUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    phone: str | None = Field(default=None, max_length=30)
    address: str | None = Field(default=None, max_length=500)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8, max_length=128)


@router.patch("/me", response_model=UserProfileResponse)
def update_me(
    payload: ProfileUpdateRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        current_user.phone = payload.phone.strip() or None
    if payload.address is not None:
        customer = db.query(Customer).filter(Customer.user_id == current_user.id).first()
        if customer:
            customer.address = payload.address.strip() or None

    client_ip = request.client.host if request.client else None
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="PROFILE_UPDATED",
        entity_type="user",
        entity_id=str(current_user.id),
        ip_address=client_ip,
    )
    db.commit()
    db.refresh(current_user)
    return serialize_user_profile(current_user)


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
    if payload.current_password == payload.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must differ from current password",
        )

    current_user.password_hash = hash_password(payload.new_password)
    client_ip = request.client.host if request.client else None
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="PASSWORD_CHANGED",
        entity_type="user",
        entity_id=str(current_user.id),
        ip_address=client_ip,
    )
    db.commit()
    return {"message": "Password updated successfully"}
