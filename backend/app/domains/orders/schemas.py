import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class CartItemIn(BaseModel):
    part_id: uuid.UUID
    quantity: int = Field(..., ge=1, le=50)


class PartCheckoutRequest(BaseModel):
    items: list[CartItemIn] = Field(..., min_length=1)
    fulfillment_method: str = Field(default="pickup", pattern="^(pickup|delivery)$")
    shipping_address: str | None = None
    payment_method: str = Field(default="bank_transfer", pattern="^(cash|bank_transfer|gcash)$")
    customer_notes: str | None = None


class PartOrderItemOut(BaseModel):
    id: uuid.UUID
    part_id: uuid.UUID | None
    part_sku: str
    part_name: str
    image_url: str | None
    unit_price: Decimal
    quantity: int
    subtotal: Decimal


class ProgressStageOut(BaseModel):
    id: uuid.UUID
    target_type: str
    reservation_id: uuid.UUID | None
    part_order_id: uuid.UUID | None
    step_order: int
    stage_key: str
    stage_label: str
    owner_department: str
    status: str
    notes: str | None
    updated_by_name: str | None
    updated_at: datetime


class PartOrderOut(BaseModel):
    id: uuid.UUID
    order_number: str
    customer_id: uuid.UUID
    customer_name: str
    customer_email: str
    customer_phone: str | None
    status: str
    fulfillment_method: str
    shipping_address: str | None
    payment_method: str
    total_amount: Decimal
    payment_status: str
    amount_due: Decimal
    customer_notes: str | None
    staff_notes: str | None
    items: list[PartOrderItemOut]
    progress_stages: list[ProgressStageOut]
    created_at: datetime


class PartOrderUpdateRequest(BaseModel):
    status: str | None = Field(default=None, pattern="^(pending|confirmed|preparing|ready|completed|cancelled)$")
    staff_notes: str | None = None


class ProgressStageUpdateRequest(BaseModel):
    status: str = Field(..., pattern="^(pending|in_progress|completed)$")
    notes: str | None = None
