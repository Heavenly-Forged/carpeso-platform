import uuid

from fastapi import APIRouter, Depends, File, Query, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_permission
from app.domains.accounting.schemas import (
    AccountingSummaryOut,
    InvoiceOut,
    LedgerEntryCreateRequest,
    LedgerEntryOut,
    PaymentDetailsRequest,
    PaymentReviewRequest,
    PaymentSubmissionOut,
    PaymentSubmitRequest,
    ProofFileOut,
)
from app.domains.accounting.service import (
    get_accounting_summary,
    get_payment_proof_file,
    list_customer_accounting,
    manage_create_ledger_entry,
    manage_list_invoices,
    manage_list_ledger,
    manage_list_payments,
    manage_review_payment,
    submit_customer_payment,
    update_customer_payment,
    upload_payment_proof,
)
from app.domains.files.service import file_response
from app.domains.users.models import User

router = APIRouter(prefix="/accounting", tags=["Accounting, Payments & Ledger"])


# --- CUSTOMER SELF-SERVICE PAYMENT & INVOICE ENDPOINTS ---

@router.get("/my")
def get_my_payments_and_invoices(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list_customer_accounting(db, current_user)


@router.post("/my/payments", response_model=PaymentSubmissionOut, status_code=status.HTTP_201_CREATED)
def post_payment_proof(
    payload: PaymentSubmitRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ip = request.client.host if request.client else None
    return submit_customer_payment(db, payload, current_user, ip_address=ip)


@router.put("/my/payments/{payment_id}", response_model=PaymentSubmissionOut)
def put_payment_proof(
    payment_id: uuid.UUID,
    payload: PaymentDetailsRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ip = request.client.host if request.client else None
    return update_customer_payment(db, payment_id, payload, current_user, ip_address=ip)


@router.post("/my/payment-proofs", response_model=ProofFileOut, status_code=status.HTTP_201_CREATED)
def post_payment_proof_file(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return upload_payment_proof(db, file, current_user)


@router.get("/payments/{payment_id}/proof")
def download_payment_proof(
    payment_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return file_response(get_payment_proof_file(db, payment_id, current_user), public=False)


# --- ACCOUNTING MANAGEMENT ENDPOINTS ---

@router.get("/manage/summary", response_model=AccountingSummaryOut)
def get_summary(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("accounting:manage")),
):
    return get_accounting_summary(db)


@router.get("/manage/payments", response_model=list[PaymentSubmissionOut])
def get_payments(
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("payments:verify")),
):
    return manage_list_payments(db, status_filter=status_filter)


@router.patch("/manage/payments/{payment_id}", response_model=PaymentSubmissionOut)
def review_payment(
    payment_id: uuid.UUID,
    payload: PaymentReviewRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("payments:verify")),
):
    ip = request.client.host if request.client else None
    return manage_review_payment(db, payment_id, payload, actor=actor, ip_address=ip)


@router.get("/manage/invoices", response_model=list[InvoiceOut])
def get_invoices(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("accounting:manage")),
):
    return manage_list_invoices(db)


@router.get("/manage/ledger", response_model=list[LedgerEntryOut])
def get_ledger(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("accounting:manage")),
):
    return manage_list_ledger(db)


@router.post("/manage/ledger", response_model=LedgerEntryOut, status_code=status.HTTP_201_CREATED)
def create_ledger_entry(
    payload: LedgerEntryCreateRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("accounting:manage")),
):
    ip = request.client.host if request.client else None
    return manage_create_ledger_entry(db, payload, actor=actor, ip_address=ip)


import os


@router.get("/payment-instructions")
def get_payment_instructions(
    _: User = Depends(get_current_user),
):
    channels = []
    bank_name = os.getenv("CARPESO_BANK_NAME", "").strip()
    bank_acct_name = os.getenv("CARPESO_BANK_ACCOUNT_NAME", "").strip()
    bank_acct_num = os.getenv("CARPESO_BANK_ACCOUNT_NUMBER", "").strip()
    if bank_name and bank_acct_name and bank_acct_num:
        channels.append({
            "method": "bank_transfer",
            "label": f"Official Bank Transfer ({bank_name})",
            "account_name": bank_acct_name,
            "account_number": bank_acct_num,
            "instructions": "Transfer the exact amount due, then keep the bank transaction reference number and receipt.",
        })

    gcash_name = os.getenv("CARPESO_GCASH_NAME", "").strip()
    gcash_num = os.getenv("CARPESO_GCASH_NUMBER", "").strip()
    if gcash_name and gcash_num:
        channels.append({
            "method": "gcash",
            "label": "Official GCash Merchant / E-Wallet",
            "account_name": gcash_name,
            "account_number": gcash_num,
            "instructions": "Send the exact amount due via GCash, then keep the 13-digit reference number and a screenshot of the receipt.",
        })

    policy = os.getenv(
        "CARPESO_PAYMENT_POLICY",
        "Vehicles: the reservation fee holds the unit and counts toward its price. The balance must be paid and verified "
        "before release. Parts orders are paid in full. Any other arrangement needs written approval from CARPESO "
        "Showroom Accounting.",
    ).strip()

    return {
        "configured": len(channels) > 0,
        "channels": channels,
        "payment_policy": policy,
        "accepted_proof_formats": ["JPG", "PNG", "WebP", "PDF", "Receipt link"],
        "unconfigured_notice": (
            "Official online transfer account details have not been published in system settings yet. "
            "Please do not send money to an account you were given elsewhere. Contact Showroom Accounting for the official "
            "recipient details, or pay on-site, before submitting proof."
        ),
    }
