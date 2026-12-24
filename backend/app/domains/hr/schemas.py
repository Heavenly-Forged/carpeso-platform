import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class EmployeeProfileOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    employee_code: str
    full_name: str
    email: str
    roles: list[str]
    department: str
    job_title: str
    hire_date: date | None
    employment_status: str
    leave_balance_days: Decimal


class EmployeeUpdateRequest(BaseModel):
    department: str | None = Field(default=None, min_length=2, max_length=80)
    job_title: str | None = Field(default=None, min_length=2, max_length=100)
    employment_status: str | None = Field(default=None, pattern="^(active|on_leave|terminated)$")
    leave_balance_days: Decimal | None = Field(default=None, ge=0)


class ClockActionRequest(BaseModel):
    notes: str | None = None


class AttendanceLogOut(BaseModel):
    id: uuid.UUID
    employee_id: uuid.UUID
    employee_code: str
    employee_name: str
    department: str
    work_date: date
    clock_in: datetime
    clock_out: datetime | None
    total_hours: Decimal | None
    status: str
    notes: str | None


class LeaveRequestCreate(BaseModel):
    leave_type: str = Field(..., pattern="^(vacation|sick|emergency|unpaid)$")
    start_date: date
    end_date: date
    reason: str = Field(..., min_length=5)


class LeaveReviewRequest(BaseModel):
    status: str = Field(..., pattern="^(approved|rejected)$")
    review_notes: str | None = None


class LeaveRequestOut(BaseModel):
    id: uuid.UUID
    reference_code: str
    employee_id: uuid.UUID
    employee_code: str
    employee_name: str
    department: str
    leave_type: str
    start_date: date
    end_date: date
    days_count: Decimal
    reason: str
    status: str
    review_notes: str | None
    reviewer_name: str | None
    reviewed_at: datetime | None
    created_at: datetime
