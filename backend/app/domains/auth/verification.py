"""Proves that a customer can read the email address they signed up with."""

import hashlib
import hmac
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, Request, status
from jose import jwt
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.email import EmailDeliveryError, send_email
from app.core.security import decode_token, verify_password
from app.domains.audit.service import record_audit_log
from app.domains.auth.models import EmailVerificationCode
from app.domains.auth.schemas import VerificationRequiredResponse
from app.domains.users.models import User

CODE_LIFETIME = timedelta(minutes=10)
RESEND_COOLDOWN = timedelta(seconds=60)
MAX_ATTEMPTS = 5
MAX_CODES_PER_USER_PER_HOUR = 5
# Generous, because mobile networks put many customers behind one address
MAX_CODES_PER_IP_PER_HOUR = 20
TOKEN_LIFETIME = timedelta(hours=24)


def client_address(request: Request) -> str | None:
    """The visitor's own address; behind Render's proxy request.client is the proxy."""
    forwarded = request.headers.get("cf-connecting-ip") or request.headers.get("x-forwarded-for", "").split(",")[0]
    return (forwarded.strip() or (request.client.host if request.client else ""))[:45] or None


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _hash_code(user_id: uuid.UUID, code: str) -> str:
    return hmac.new(settings.JWT_SECRET_KEY.encode(), f"{user_id}:{code}".encode(), hashlib.sha256).hexdigest()


def _password_fingerprint(user: User) -> str:
    return hashlib.sha256(user.password_hash.encode()).hexdigest()[:24]


def _create_token(user: User) -> str:
    # Tied to the password: if someone else signs up with this address in the meantime,
    # a code entered here can never activate the account with their password.
    payload = {
        "sub": str(user.id),
        "type": "verify_email",
        "pwd": _password_fingerprint(user),
        "exp": _now() + TOKEN_LIFETIME,
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def _user_from_token(db: Session, token: str) -> User:
    payload = decode_token(token) or {}
    user = None
    if payload.get("type") == "verify_email":
        # The row lock makes attempts and resends count one at a time
        user = db.query(User).filter(User.id == uuid.UUID(payload["sub"])).with_for_update().first()
    if not user or not user.is_active or payload.get("pwd") != _password_fingerprint(user):
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail="This verification has expired. Please sign in or register again.",
        )
    return user


def _latest_code(db: Session, user: User) -> EmailVerificationCode | None:
    return (
        db.query(EmailVerificationCode)
        .filter(EmailVerificationCode.user_id == user.id)
        .order_by(EmailVerificationCode.created_at.desc())
        .first()
    )


def _is_usable(code: EmailVerificationCode | None) -> bool:
    return bool(code) and code.attempts < MAX_ATTEMPTS and _now() - code.created_at < CODE_LIFETIME


def _wait_seconds(code: EmailVerificationCode | None) -> int:
    if not code:
        return 0
    return max(0, int((code.created_at + RESEND_COOLDOWN - _now()).total_seconds()))


def _count_recent(db: Session, *conditions) -> int:
    return (
        db.query(EmailVerificationCode)
        .filter(EmailVerificationCode.created_at > _now() - timedelta(hours=1), *conditions)
        .count()
    )


def check_address_limit(db: Session, ip_address: str | None) -> None:
    if ip_address and _count_recent(db, EmailVerificationCode.ip_address == ip_address) >= MAX_CODES_PER_IP_PER_HOUR:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many verification emails were requested from your network. Please try again in an hour.",
        )


def _send_code(db: Session, user: User, ip_address: str | None) -> EmailVerificationCode:
    """Emails a new code, or raises. The caller must hold a lock on the user row."""
    check_address_limit(db, ip_address)
    if _count_recent(db, EmailVerificationCode.user_id == user.id) >= MAX_CODES_PER_USER_PER_HOUR:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many codes were requested for this email. Please try again in an hour.",
        )

    code = f"{secrets.randbelow(1_000_000):06d}"
    row = EmailVerificationCode(user_id=user.id, code_hash=_hash_code(user.id, code), ip_address=ip_address, attempts=0)
    db.add(row)
    email = user.email
    db.commit()  # releases the lock before the slow part

    minutes = int(CODE_LIFETIME.total_seconds() // 60)
    # The name typed at sign-up is left out on purpose: anyone could use it to send
    # their own message to a stranger's inbox.
    try:
        send_email(
            email,
            f"{code} is your CARPESO verification code",
            f"Your CARPESO verification code is {code}\n\n"
            f"Enter it on the CARPESO website within {minutes} minutes to finish creating your account.\n\n"
            "CARPESO staff will never ask you for this code. If you did not sign up, ignore this email.\n",
            '<div style="font-family:Arial,sans-serif;max-width:440px;margin:0 auto;padding:24px;color:#18181b">'
            '<p style="font-size:18px;font-weight:bold;letter-spacing:2px;margin:0 0 20px">CARPESO</p>'
            '<p style="margin:0 0 12px">Enter this code to finish creating your account:</p>'
            '<p style="font-size:32px;font-weight:bold;letter-spacing:8px;background:#f4f4f5;border-radius:8px;'
            f'padding:16px;text-align:center;margin:0 0 16px">{code}</p>'
            f'<p style="margin:0 0 12px">It works for {minutes} minutes.</p>'
            '<p style="font-size:12px;color:#71717a;margin:0">CARPESO staff will never ask you for this code. '
            "If you did not sign up, ignore this email.</p></div>",
        )
    except EmailDeliveryError as exc:
        # An email that never left must not use up the customer's limit
        db.delete(row)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="We could not send the verification email. Please try again in a few minutes.",
        ) from exc
    return row


def start_verification(
    db: Session, user: User, password: str, ip_address: str | None
) -> VerificationRequiredResponse:
    """Used after sign-up and after a correct password. Problems sending are reported, not raised."""
    user = db.query(User).filter(User.id == user.id).populate_existing().with_for_update().one()
    if not verify_password(password, user.password_hash):
        # Someone else registered this unconfirmed address a moment later
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Someone else is signing up with this email. Please register again.",
        )
    token = _create_token(user)
    row, problem = _latest_code(db, user), None
    if not _is_usable(row) and not _wait_seconds(row):
        try:
            row = _send_code(db, user, ip_address)
        except HTTPException as exc:
            problem = exc.detail
    db.commit()
    return VerificationRequiredResponse(
        verification_token=token,
        email=user.email,
        resend_in=0 if problem else _wait_seconds(row),
        problem=problem,
    )


def resend_code(db: Session, token: str, ip_address: str | None) -> VerificationRequiredResponse:
    user = _user_from_token(db, token)
    _reject_if_verified(user)
    wait = _wait_seconds(_latest_code(db, user))
    if wait:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Please wait {wait} seconds before asking for another code.",
        )
    row = _send_code(db, user, ip_address)
    return VerificationRequiredResponse(
        verification_token=token, email=user.email, resend_in=_wait_seconds(row)
    )


def _reject_if_verified(user: User) -> None:
    if user.email_verified_at:
        raise HTTPException(
            status_code=status.HTTP_410_GONE, detail="This email is already verified. Please sign in."
        )


def verify_code(db: Session, token: str, code: str, ip_address: str | None) -> User:
    user = _user_from_token(db, token)
    _reject_if_verified(user)
    row = _latest_code(db, user)
    if not _is_usable(row):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This code has expired or was tried too many times. Please ask for a new one.",
        )
    if not hmac.compare_digest(row.code_hash, _hash_code(user.id, code)):
        row.attempts += 1
        left = MAX_ATTEMPTS - row.attempts
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"That code is not correct. {left} {'try' if left == 1 else 'tries'} left."
                if left
                else "That code is not correct. Please ask for a new one."
            ),
        )

    user.email_verified_at = _now()
    row.attempts = MAX_ATTEMPTS  # a code works once
    record_audit_log(
        db,
        actor_id=user.id,
        action="EMAIL_VERIFIED",
        entity_type="auth",
        entity_id=str(user.id),
        ip_address=ip_address,
    )
    db.commit()
    return user
