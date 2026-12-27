import uuid

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.core.database import get_db
from app.core.security import decode_token
from app.domains.users.models import Role, User

bearer_scheme = HTTPBearer(auto_error=False)


def needs_email_verification(user: User) -> bool:
    # Staff accounts are created by an administrator, so only customers are asked
    return settings.email_verification_enabled and user.user_type == "customer" and user.email_verified_at is None


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")

    payload = decode_token(credentials.credentials)
    if not payload or payload.get("type") != "access" or not payload.get("sub"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired access token")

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
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account inactive or not found")
    if needs_email_verification(user):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Please sign in to verify your email")

    return user


def get_user_permission_codes(user: User) -> set[str]:
    codes: set[str] = set()
    for role in user.roles:
        for perm in role.permissions:
            codes.add(perm.code)
    return codes


def require_employee(current_user: User = Depends(get_current_user)) -> User:
    if current_user.user_type != "employee":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Management portal access denied")
    return current_user


def require_any_permission(*permission_codes: str):
    def _dependency(current_user: User = Depends(get_current_user)) -> User:
        if "Superadmin" in {r.name for r in current_user.roles}:
            return current_user
        if not get_user_permission_codes(current_user).intersection(permission_codes):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Missing required permission: {' or '.join(permission_codes)}",
            )
        return current_user

    return _dependency


def require_permission(permission_code: str):
    def _dependency(current_user: User = Depends(get_current_user)) -> User:
        role_names = {r.name for r in current_user.roles}
        if "Superadmin" in role_names:
            return current_user
        if permission_code not in get_user_permission_codes(current_user):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Missing required permission: {permission_code}",
            )
        return current_user

    return _dependency
