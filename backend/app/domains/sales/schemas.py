import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, Field

from app.domains.orders.schemas import ProgressStageOut


class ReservationCreateRequest(BaseModel):
    vehicle_id: uuid.UUID
    preferred_payment_method: str = Field(default="bank_transfer", pattern="^(cash|bank_transfer|financing)$")
    customer_notes: str | None = None


class ReservationManageUpdateRequest(BaseModel):
    status: str | None = Field(default=None, pattern="^(pending|confirmed|rejected|cancelled|completed)$")
    sales_notes: str | None = None
    assigned_to: uuid.UUID | None = None


class ReservationOut(BaseModel):
    id: uuid.UUID
    reference_code: str
    customer_id: uuid.UUID
    customer_name: str
    customer_email: str
    customer_phone: str | None
    vehicle_id: uuid.UUID
    vehicle_sku: str
    vehicle_label: str
    vehicle_price: Decimal
    vehicle_image: str | None
    vehicle_category: str | None
    vehicle_condition: str | None
    vehicle_specs: dict[str, Any]
    status: str
    reservation_fee: Decimal
    payment_status: str
    payment_for: str  # what amount_due is: reservation_fee | balance
    amount_paid: Decimal
    amount_due: Decimal
    balance: Decimal
    progress_stages: list[ProgressStageOut]
    preferred_payment_method: str
    customer_notes: str | None
    sales_notes: str | None
    assigned_to: uuid.UUID | None
    assignee_name: str | None
    created_at: datetime


class AppointmentCreateRequest(BaseModel):
    vehicle_id: uuid.UUID
    appointment_type: str = Field(default="viewing", pattern="^(viewing|test_drive)$")
    scheduled_at: datetime
    customer_notes: str | None = None


class AppointmentManageUpdateRequest(BaseModel):
    status: str | None = Field(default=None, pattern="^(pending|confirmed|completed|cancelled|no_show)$")
    scheduled_at: datetime | None = None
    sales_notes: str | None = None
    assigned_to: uuid.UUID | None = None


class AppointmentOut(BaseModel):
    id: uuid.UUID
    reference_code: str
    customer_id: uuid.UUID
    customer_name: str
    customer_email: str
    customer_phone: str | None
    vehicle_id: uuid.UUID
    vehicle_sku: str
    vehicle_label: str
    vehicle_image: str | None
    appointment_type: str
    scheduled_at: datetime
    status: str
    customer_notes: str | None
    sales_notes: str | None
    assigned_to: uuid.UUID | None
    assignee_name: str | None
    created_at: datetime


class SalesStaffOut(BaseModel):
    id: uuid.UUID
    full_name: str
    email: str
