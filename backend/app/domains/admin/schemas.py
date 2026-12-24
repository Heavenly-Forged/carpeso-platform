import uuid
from datetime import date, datetime
from typing import Any

from pydantic import BaseModel, EmailStr, Field


class DepartmentOut(BaseModel):
    id: uuid.UUID
    name: str
    description: str | None


class EmployeeSummaryOut(BaseModel):
    id: uuid.UUID
    employee_code: str
    department_id: uuid.UUID | None
    department_name: str | None
    position: str
    employment_status: str
    hire_date: date | None


class AdminUserOut(BaseModel):
    id: uuid.UUID
    email: EmailStr
    full_name: str
    phone: str | None
    user_type: str
    is_active: bool
    roles: list[str]
    employee_profile: EmployeeSummaryOut | None = None
    created_at: datetime


class CreateEmployeeRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=30)
    password: str = Field(..., min_length=8, max_length=128)
    employee_code: str = Field(..., min_length=2, max_length=40)
    department_id: uuid.UUID | None = None
    position: str = Field(..., min_length=2, max_length=100)
    hire_date: date | None = None
    role_names: list[str] = Field(..., min_length=1)


class UpdateUserStatusRequest(BaseModel):
    is_active: bool


class UpdateUserRolesRequest(BaseModel):
    role_names: list[str] = Field(..., min_length=1)


class AdminResetPasswordRequest(BaseModel):
    new_password: str = Field(..., min_length=8, max_length=128)


class PermissionOut(BaseModel):
    id: uuid.UUID
    code: str
    module: str
    description: str | None


class RoleWithPermissionsOut(BaseModel):
    id: uuid.UUID
    name: str
    description: str | None
    is_system_role: bool
    permissions: list[str]


class UpdateRolePermissionsRequest(BaseModel):
    permission_codes: list[str]


class AuditLogOut(BaseModel):
    id: uuid.UUID
    actor_id: uuid.UUID | None
    actor_email: str | None
    actor_name: str | None
    action: str
    entity_type: str
    entity_id: str | None
    before_state: dict[str, Any] | None
    after_state: dict[str, Any] | None
    ip_address: str | None
    created_at: datetime
