from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.dependencies import get_user_permission_codes, needs_email_verification
from app.core.security import hash_password, verify_password
from app.domains.audit.service import record_audit_log
from app.domains.auth.schemas import CustomerRegisterRequest, UserProfileResponse
from app.domains.orders.models import PartOrder
from app.domains.sales.models import Appointment, Reservation
from app.domains.users.models import Customer, Role, User


def serialize_user_profile(user: User) -> UserProfileResponse:
    role_names = sorted([r.name for r in user.roles])
    perm_codes = sorted(list(get_user_permission_codes(user)))
    customer = user.customer_profile
    return UserProfileResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        address=customer.address if customer else None,
        city=customer.city if customer else None,
        user_type=user.user_type,
        is_active=user.is_active,
        roles=role_names,
        permissions=perm_codes,
        created_at=user.created_at,
    )


def _can_be_registered_again(db: Session, user: User) -> bool:
    """An address nobody confirmed stays free, so a typo or a prank cannot block its real owner."""
    if not user.is_active or not needs_email_verification(user):
        return False
    customer = user.customer_profile
    # Accounts from before email was set up may already hold bookings; those keep their password
    return customer is None or not any(
        db.query(model.id).filter(model.customer_id == customer.id).first()
        for model in (Reservation, Appointment, PartOrder)
    )


def register_customer(db: Session, payload: CustomerRegisterRequest, ip_address: str | None = None) -> User:
    normalized_email = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == normalized_email).with_for_update().first()
    if existing and _can_be_registered_again(db, existing):
        existing.password_hash = hash_password(payload.password)
        existing.full_name = payload.full_name.strip()
        existing.phone = payload.phone.strip() if payload.phone else None
        record_audit_log(
            db,
            actor_id=existing.id,
            action="CUSTOMER_REGISTERED_AGAIN",
            entity_type="user",
            entity_id=str(existing.id),
            after_state={"email": existing.email, "full_name": existing.full_name},
            ip_address=ip_address,
        )
        db.commit()
        return existing
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered")

    customer_role = db.query(Role).filter(Role.name == "Customer").first()
    if not customer_role:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="System role 'Customer' not initialized. Run seed script first.",
        )

    user = User(
        email=normalized_email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        phone=payload.phone.strip() if payload.phone else None,
        user_type="customer",
        is_active=True,
    )
    user.roles.append(customer_role)
    db.add(user)
    try:
        db.flush()
    except IntegrityError:  # the form was submitted twice at the same moment
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered")

    customer = Customer(
        user_id=user.id,
        address=payload.address,
        city=payload.city,
    )
    db.add(customer)

    record_audit_log(
        db,
        actor_id=user.id,
        action="CUSTOMER_REGISTERED",
        entity_type="user",
        entity_id=str(user.id),
        after_state={"email": user.email, "full_name": user.full_name},
        ip_address=ip_address,
    )

    db.commit()
    return (
        db.query(User)
        .options(joinedload(User.roles).joinedload(Role.permissions))
        .filter(User.id == user.id)
        .first()
    )


def authenticate_user(db: Session, email: str, password: str, ip_address: str | None = None) -> User:
    normalized_email = email.strip().lower()
    user = (
        db.query(User)
        .options(joinedload(User.roles).joinedload(Role.permissions))
        .filter(User.email == normalized_email)
        .first()
    )

    if not user or not verify_password(password, user.password_hash):
        record_audit_log(
            db,
            actor_id=user.id if user else None,
            action="LOGIN_FAILED",
            entity_type="auth",
            entity_id=normalized_email,
            ip_address=ip_address,
        )
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated")

    record_audit_log(
        db,
        actor_id=user.id,
        action="LOGIN_SUCCESS",
        entity_type="auth",
        entity_id=str(user.id),
        ip_address=ip_address,
    )
    db.commit()
    return user


def update_user_profile(db, user, full_name=None, phone=None, address=None, avatar_url=None):
    if full_name is not None and hasattr(user, "full_name"):
        user.full_name = full_name.strip()
    if phone is not None and hasattr(user, "phone"):
        user.phone = phone.strip() or None
    if address is not None and hasattr(user, "address"):
        user.address = address.strip() or None
    if avatar_url is not None and hasattr(user, "avatar_url"):
        user.avatar_url = avatar_url.strip() or None
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
