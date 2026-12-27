import uuid

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.core.database import get_db
from app.core.dependencies import get_current_user, needs_email_verification
from app.core.security import create_access_token, create_refresh_token, decode_token
from app.domains.audit.service import record_audit_log
from app.domains.auth.schemas import (
    AuthTokenResponse,
    CustomerRegisterRequest,
    LoginRequest,
    ResendCodeRequest,
    UserProfileResponse,
    VerificationRequiredResponse,
    VerifyEmailRequest,
)
from app.domains.auth.service import authenticate_user, register_customer, serialize_user_profile
from app.domains.auth.verification import (
    check_address_limit,
    client_address,
    resend_code,
    start_verification,
    verify_code,
)
from app.domains.users.models import Role, User

router = APIRouter(prefix="/auth", tags=["Authentication"])

REFRESH_COOKIE_NAME = "carpeso_refresh_token"


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    _write_refresh_cookie(response, refresh_token, settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60)


def _write_refresh_cookie(response: Response, value: str, max_age: int) -> None:
    # Deployed, the frontend and API are on different sites. Browsers only store and
    # send a cookie across sites when it is SameSite=None; Secure. Partitioned keeps
    # it working in browsers that block ordinary third-party cookies.
    attributes = "SameSite=None; Secure; Partitioned" if settings.cross_site_cookies else "SameSite=Lax"
    response.headers.append(
        "set-cookie",
        f"{REFRESH_COOKIE_NAME}={value}; HttpOnly; Max-Age={max_age}; Path=/api/v1/auth; {attributes}",
    )


def _start_session(response: Response, user: User) -> AuthTokenResponse:
    _set_refresh_cookie(response, create_refresh_token(str(user.id)))
    return AuthTokenResponse(
        access_token=create_access_token(str(user.id), {"user_type": user.user_type}),
        user=serialize_user_profile(user),
    )


@router.post("/register", response_model=AuthTokenResponse | VerificationRequiredResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: CustomerRegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    client_ip = client_address(request)
    if settings.email_verification_enabled:
        check_address_limit(db, client_ip)
    user = register_customer(db, payload, ip_address=client_ip)
    if needs_email_verification(user):
        return start_verification(db, user, payload.password, client_ip)
    return _start_session(response, user)


@router.post("/verify-email", response_model=AuthTokenResponse)
def verify_email(
    payload: VerifyEmailRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    user = verify_code(db, payload.verification_token, payload.code, client_address(request))
    return _start_session(response, user)


@router.post("/resend-code", response_model=VerificationRequiredResponse)
def resend_verification_code(payload: ResendCodeRequest, request: Request, db: Session = Depends(get_db)):
    return resend_code(db, payload.verification_token, client_address(request))


@router.post("/login", response_model=AuthTokenResponse | VerificationRequiredResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    client_ip = client_address(request)
    user = authenticate_user(db, payload.email, payload.password, ip_address=client_ip)
    if needs_email_verification(user):
        return start_verification(db, user, payload.password, client_ip)
    return _start_session(response, user)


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
    if needs_email_verification(user):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Please sign in to verify your email")

    return _start_session(response, user)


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

    _write_refresh_cookie(response, "", 0)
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
    city: str | None = Field(default=None, max_length=100)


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
    # Only touch fields the client sent; an explicit null clears an optional field.
    changes = {k: (v.strip() or None if v else None) for k, v in payload.model_dump(exclude_unset=True).items()}
    before = {"full_name": current_user.full_name, "phone": current_user.phone}

    if "full_name" in changes:
        if not changes["full_name"] or len(changes["full_name"]) < 2:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Full name is required")
        current_user.full_name = changes["full_name"]
    if "phone" in changes:
        current_user.phone = changes["phone"]
    if current_user.user_type == "customer" and {"address", "city"} & changes.keys():
        customer = current_user.customer_profile
        if not customer:
            customer = Customer(user_id=current_user.id)
            db.add(customer)
        for field in ("address", "city"):
            if field in changes:
                setattr(customer, field, changes[field])

    client_ip = request.client.host if request.client else None
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="PROFILE_UPDATED",
        entity_type="user",
        entity_id=str(current_user.id),
        before_state=before,
        after_state={"full_name": current_user.full_name, "phone": current_user.phone},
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
