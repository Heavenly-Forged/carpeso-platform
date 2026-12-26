import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class PaymentSubmitRequest(BaseModel):
    target_type: str = Field(..., pattern="^(reservation|part_order)$")
    reservation_id: uuid.UUID | None = None
    part_order_id: uuid.UUID | None = None
    reference_number: str = Field(..., min_length=3, max_length=80)
    amount: Decimal = Field(..., gt=0)
    payment_method: str = Field(default="bank_transfer", pattern="^(bank_transfer|gcash|cash|financing)$")
    proof_url: str | None = None
    payment_date: str | None = None
    notes: str | None = None
    rejection_reason: str | None = None


class PaymentReviewRequest(BaseModel):
    status: str = Field(..., pattern="^(verified|rejected)$")
    review_notes: str | None = None


class PaymentSubmissionOut(BaseModel):
    id: uuid.UUID
    reference_number: str
    target_type: str
    reservation_id: uuid.UUID | None
    part_order_id: uuid.UUID | None
    target_code: str
    customer_id: uuid.UUID
    customer_name: str
    customer_email: str
    amount: Decimal
    payment_method: str
    proof_url: str | None
    notes: str | None
    status: str
    review_notes: str | None
    verifier_name: str | None
    verified_at: datetime | None
    created_at: datetime


class InvoiceOut(BaseModel):
    id: uuid.UUID
    invoice_number: str
    target_type: str
    reservation_id: uuid.UUID | None
    part_order_id: uuid.UUID | None
    target_code: str
    customer_id: uuid.UUID
    customer_name: str
    customer_email: str
    subtotal: Decimal
    tax_amount: Decimal
    total_amount: Decimal
    status: str
    issuer_name: str | None
    issued_at: datetime


class LedgerEntryCreateRequest(BaseModel):
    entry_type: str = Field(..., pattern="^(income|expense)$")
    category: str = Field(..., min_length=2, max_length=50)
    description: str = Field(..., min_length=3)
    amount: Decimal = Field(..., gt=0)
    reference_code: str | None = None


class LedgerEntryOut(BaseModel):
    id: uuid.UUID
    entry_code: str
    entry_type: str
    category: str
    description: str
    amount: Decimal
    reference_code: str | None
    recorder_name: str | None
    recorded_at: datetime


class AccountingSummaryOut(BaseModel):
    total_income: Decimal
    total_expenses: Decimal
    net_balance: Decimal
    pending_payments_count: int
    invoices_issued_count: int
