import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field, field_validator


class PaymentDetailsRequest(BaseModel):
    reference_number: str = Field(..., min_length=3, max_length=80)
    amount: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)
    payment_method: str = Field(default="bank_transfer", pattern="^(bank_transfer|gcash|cash|financing)$")
    proof_url: str | None = Field(default=None, max_length=2000)
    proof_file_id: uuid.UUID | None = None
    payment_date: date | None = None
    notes: str | None = Field(default=None, max_length=1000)

    @field_validator("proof_url")
    @classmethod
    def _require_web_link(cls, value: str | None) -> str | None:
        value = (value or "").strip() or None
        # Staff open this link, so only real web addresses are accepted.
        if value and not value.lower().startswith(("https://", "http://")):
            raise ValueError("Receipt link must start with http:// or https://")
        return value

    @field_validator("reference_number")
    @classmethod
    def _strip_reference(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 3:
            raise ValueError("Reference number must be at least 3 characters")
        return value


class PaymentSubmitRequest(PaymentDetailsRequest):
    target_type: str = Field(..., pattern="^(reservation|part_order)$")
    reservation_id: uuid.UUID | None = None
    part_order_id: uuid.UUID | None = None


class ProofFileOut(BaseModel):
    id: uuid.UUID
    filename: str
    content_type: str
    size_bytes: int


class PaymentReviewRequest(BaseModel):
    status: str = Field(..., pattern="^(verified|rejected)$")
    review_notes: str | None = Field(default=None, max_length=1000)
    # The version the reviewer was looking at; customers can edit pending proofs.
    expected_updated_at: datetime | None = None


class PaymentSubmissionOut(BaseModel):
    id: uuid.UUID
    reference_number: str
    target_type: str
    reservation_id: uuid.UUID | None
    part_order_id: uuid.UUID | None
    target_code: str
    target_label: str
    target_status: str | None
    payment_for: str  # reservation_fee | balance | full
    expected_amount: Decimal | None
    remaining_total: Decimal | None  # everything unpaid before this payment
    customer_id: uuid.UUID
    customer_name: str
    customer_email: str
    customer_phone: str | None
    amount: Decimal
    payment_method: str
    payment_date: date | None
    proof_url: str | None
    proof_file: ProofFileOut | None
    notes: str | None
    status: str
    review_notes: str | None
    verifier_name: str | None
    verified_at: datetime | None
    created_at: datetime
    updated_at: datetime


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
