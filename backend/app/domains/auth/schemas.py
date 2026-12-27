import uuid
from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class CustomerRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=30)
    password: str = Field(..., min_length=8, max_length=128)
    address: str | None = None
    city: str | None = Field(default=None, max_length=100)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserProfileResponse(BaseModel):
    id: uuid.UUID
    email: EmailStr
    full_name: str
    phone: str | None
    address: str | None = None
    city: str | None = None
    user_type: str
    is_active: bool
    roles: list[str]
    permissions: list[str]
    created_at: datetime


class VerificationRequiredResponse(BaseModel):
    """The password was accepted, but the email address still has to be confirmed."""

    verification_required: bool = True
    verification_token: str
    email: EmailStr
    resend_in: int = 0
    problem: str | None = None


class VerifyEmailRequest(BaseModel):
    verification_token: str = Field(..., max_length=2000)
    code: str = Field(..., pattern=r"^[0-9]{6}$")


class ResendCodeRequest(BaseModel):
    verification_token: str = Field(..., max_length=2000)


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfileResponse
