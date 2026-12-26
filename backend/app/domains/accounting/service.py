import secrets
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.domains.accounting.models import Invoice, LedgerEntry, PaymentSubmission
from app.domains.accounting.schemas import (
    AccountingSummaryOut,
    InvoiceOut,
    LedgerEntryCreateRequest,
    LedgerEntryOut,
    PaymentReviewRequest,
    PaymentSubmissionOut,
    PaymentSubmitRequest,
)
from app.domains.audit.service import record_audit_log
from app.domains.orders.models import PartOrder, PurchaseProgressStage
from app.domains.orders.service import get_or_init_reservation_progress
from app.domains.sales.models import Reservation
from app.domains.users.models import Customer, User


def _gen_code(prefix: str) -> str:
    year = datetime.now(timezone.utc).year
    token = secrets.token_hex(3).upper()
    return f"{prefix}-{year}-{token}"


def _get_or_create_customer(db: Session, user: User) -> Customer:
    if user.user_type != "customer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only customer accounts can submit payment proofs",
        )
    customer = db.query(Customer).filter(Customer.user_id == user.id).first()
    if not customer:
        customer = Customer(user_id=user.id)
        db.add(customer)
        db.flush()
    return customer


def serialize_payment(p: PaymentSubmission) -> PaymentSubmissionOut:
    cust_user = p.customer.user if p.customer else None
    target_code = ""
    if p.target_type == "reservation" and p.reservation:
        target_code = p.reservation.reference_code
    elif p.target_type == "part_order" and p.part_order:
        target_code = p.part_order.order_number

    return PaymentSubmissionOut(
        id=p.id,
        reference_number=p.reference_number,
        target_type=p.target_type,
        reservation_id=p.reservation_id,
        part_order_id=p.part_order_id,
        target_code=target_code,
        customer_id=p.customer_id,
        customer_name=cust_user.full_name if cust_user else "Unknown Customer",
        customer_email=cust_user.email if cust_user else "",
        amount=p.amount,
        payment_method=p.payment_method,
        proof_url=p.proof_url,
        notes=p.notes,
        status=p.status,
        review_notes=p.review_notes,
        verifier_name=p.verifier.full_name if p.verifier else None,
        verified_at=p.verified_at,
        created_at=p.created_at,
    )


def serialize_invoice(inv: Invoice) -> InvoiceOut:
    cust_user = inv.customer.user if inv.customer else None
    target_code = ""
    if inv.target_type == "reservation" and inv.reservation:
        target_code = inv.reservation.reference_code
    elif inv.target_type == "part_order" and inv.part_order:
        target_code = inv.part_order.order_number

    return InvoiceOut(
        id=inv.id,
        invoice_number=inv.invoice_number,
        target_type=inv.target_type,
        reservation_id=inv.reservation_id,
        part_order_id=inv.part_order_id,
        target_code=target_code,
        customer_id=inv.customer_id,
        customer_name=cust_user.full_name if cust_user else "Unknown Customer",
        customer_email=cust_user.email if cust_user else "",
        subtotal=inv.subtotal,
        tax_amount=inv.tax_amount,
        total_amount=inv.total_amount,
        status=inv.status,
        issuer_name=inv.issuer.full_name if inv.issuer else None,
        issued_at=inv.issued_at,
    )


def serialize_ledger(entry: LedgerEntry) -> LedgerEntryOut:
    return LedgerEntryOut(
        id=entry.id,
        entry_code=entry.entry_code,
        entry_type=entry.entry_type,
        category=entry.category,
        description=entry.description,
        amount=entry.amount,
        reference_code=entry.reference_code,
        recorder_name=entry.recorder.full_name if entry.recorder else None,
        recorded_at=entry.recorded_at,
    )


def _load_payment(db: Session, payment_id: uuid.UUID) -> PaymentSubmission:
    p = (
        db.query(PaymentSubmission)
        .options(
            joinedload(PaymentSubmission.customer).joinedload(Customer.user),
            joinedload(PaymentSubmission.reservation),
            joinedload(PaymentSubmission.part_order),
            joinedload(PaymentSubmission.verifier),
        )
        .filter(PaymentSubmission.id == payment_id)
        .first()
    )
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment submission not found")
    return p


def submit_customer_payment(
    db: Session,
    payload: PaymentSubmitRequest,
    user: User,
    ip_address: str | None = None,
) -> PaymentSubmissionOut:
    customer = _get_or_create_customer(db, user)

    if payload.target_type == "reservation":
        if not payload.reservation_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="reservation_id is required")
        res = db.query(Reservation).filter(Reservation.id == payload.reservation_id).first()
        if not res or res.customer_id != customer.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found")
        target_code = res.reference_code
    else:
        if not payload.part_order_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="part_order_id is required")
        order = db.query(PartOrder).filter(PartOrder.id == payload.part_order_id).first()
        if not order or order.customer_id != customer.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Part order not found")
        target_code = order.order_number

    existing_verified = (
        db.query(PaymentSubmission)
        .filter(
            PaymentSubmission.customer_id == customer.id,
            PaymentSubmission.target_type == payload.target_type,
            PaymentSubmission.status == "verified",
            (
                PaymentSubmission.reservation_id == payload.reservation_id
                if payload.target_type == "reservation"
                else PaymentSubmission.part_order_id == payload.part_order_id
            ),
        )
        .first()
    )
    if existing_verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A verified payment already exists for this transaction. Contact Accounting for adjustments.",
        )

    payment = PaymentSubmission(
        reference_number=payload.reference_number.strip(),
        target_type=payload.target_type,
        reservation_id=payload.reservation_id if payload.target_type == "reservation" else None,
        part_order_id=payload.part_order_id if payload.target_type == "part_order" else None,
        customer_id=customer.id,
        amount=payload.amount,
        payment_method=payload.payment_method,
        proof_url=payload.proof_url.strip() if payload.proof_url else None,
        notes=payload.notes,
        status="pending",
    )
    db.add(payment)
    db.flush()

    record_audit_log(
        db,
        actor_id=user.id,
        action="PAYMENT_SUBMITTED",
        entity_type="payment_submission",
        entity_id=str(payment.id),
        after_state={
            "reference_number": payment.reference_number,
            "target_code": target_code,
            "amount": str(payment.amount),
        },
        ip_address=ip_address,
    )
    db.commit()
    return serialize_payment(_load_payment(db, payment.id))


def list_customer_accounting(db: Session, user: User) -> dict:
    customer = _get_or_create_customer(db, user)
    payments = (
        db.query(PaymentSubmission)
        .options(
            joinedload(PaymentSubmission.customer).joinedload(Customer.user),
            joinedload(PaymentSubmission.reservation),
            joinedload(PaymentSubmission.part_order),
            joinedload(PaymentSubmission.verifier),
        )
        .filter(PaymentSubmission.customer_id == customer.id)
        .order_by(PaymentSubmission.created_at.desc())
        .all()
    )
    invoices = (
        db.query(Invoice)
        .options(
            joinedload(Invoice.customer).joinedload(Customer.user),
            joinedload(Invoice.reservation),
            joinedload(Invoice.part_order),
            joinedload(Invoice.issuer),
        )
        .filter(Invoice.customer_id == customer.id)
        .order_by(Invoice.issued_at.desc())
        .all()
    )
    return {
        "payments": [serialize_payment(p) for p in payments],
        "invoices": [serialize_invoice(inv) for inv in invoices],
    }


def manage_list_payments(db: Session, status_filter: str | None = None) -> list[PaymentSubmissionOut]:
    query = db.query(PaymentSubmission).options(
        joinedload(PaymentSubmission.customer).joinedload(Customer.user),
        joinedload(PaymentSubmission.reservation),
        joinedload(PaymentSubmission.part_order),
        joinedload(PaymentSubmission.verifier),
    )
    if status_filter:
        query = query.filter(PaymentSubmission.status == status_filter)
    rows = query.order_by(PaymentSubmission.created_at.desc()).all()
    return [serialize_payment(p) for p in rows]


def manage_review_payment(
    db: Session,
    payment_id: uuid.UUID,
    payload: PaymentReviewRequest,
    actor: User,
    ip_address: str | None = None,
) -> PaymentSubmissionOut:
    p = _load_payment(db, payment_id)
    if p.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Payment has already been {p.status}",
        )

    p.status = payload.status
    p.review_notes = payload.review_notes
    p.verified_by = actor.id
    p.verified_at = datetime.now(timezone.utc)

    if payload.status == "verified":
        # 1. Generate official Invoice / Receipt (12% VAT breakdown included)
        total = p.amount
        subtotal = (total / Decimal("1.12")).quantize(Decimal("0.01"))
        tax_amount = (total - subtotal).quantize(Decimal("0.01"))
        inv_number = _gen_code("INV")

        invoice = Invoice(
            invoice_number=inv_number,
            target_type=p.target_type,
            reservation_id=p.reservation_id,
            part_order_id=p.part_order_id,
            customer_id=p.customer_id,
            subtotal=subtotal,
            tax_amount=tax_amount,
            total_amount=total,
            status="paid",
            issued_by=actor.id,
        )
        db.add(invoice)
        db.flush()

        # 2. Record Income in Financial Ledger
        target_code = (
            p.reservation.reference_code
            if p.target_type == "reservation" and p.reservation
            else (p.part_order.order_number if p.part_order else p.reference_number)
        )
        ledger = LedgerEntry(
            entry_code=_gen_code("LDG"),
            entry_type="income",
            category="vehicle_reservation" if p.target_type == "reservation" else "parts_sale",
            description=f"Verified {p.payment_method.upper()} payment ({p.reference_number}) for {target_code}",
            amount=total,
            reference_code=inv_number,
            recorded_by=actor.id,
        )
        db.add(ledger)

        # 3. Advance Purchase Progress Stage & Confirm Pending Booking/Order
        if p.target_type == "reservation" and p.reservation_id:
            get_or_init_reservation_progress(db, p.reservation_id)
            stage = (
                db.query(PurchaseProgressStage)
                .filter(
                    PurchaseProgressStage.reservation_id == p.reservation_id,
                    PurchaseProgressStage.stage_key == "payment_verified",
                )
                .first()
            )
            if stage:
                stage.status = "completed"
                stage.notes = f"Verified via {inv_number} (Ref: {p.reference_number})"
                stage.updated_by = actor.id
            if p.reservation and p.reservation.status == "pending":
                p.reservation.status = "confirmed"

        elif p.target_type == "part_order" and p.part_order_id:
            stage = (
                db.query(PurchaseProgressStage)
                .filter(
                    PurchaseProgressStage.part_order_id == p.part_order_id,
                    PurchaseProgressStage.stage_key == "payment_verified",
                )
                .first()
            )
            if stage:
                stage.status = "completed"
                stage.notes = f"Verified via {inv_number} (Ref: {p.reference_number})"
                stage.updated_by = actor.id
            if p.part_order and p.part_order.status == "pending":
                p.part_order.status = "confirmed"

    record_audit_log(
        db,
        actor_id=actor.id,
        action=f"PAYMENT_{payload.status.upper()}",
        entity_type="payment_submission",
        entity_id=str(p.id),
        after_state={"reference_number": p.reference_number, "status": p.status, "amount": str(p.amount)},
        ip_address=ip_address,
    )
    db.commit()
    return serialize_payment(_load_payment(db, p.id))


def manage_list_invoices(db: Session) -> list[InvoiceOut]:
    rows = (
        db.query(Invoice)
        .options(
            joinedload(Invoice.customer).joinedload(Customer.user),
            joinedload(Invoice.reservation),
            joinedload(Invoice.part_order),
            joinedload(Invoice.issuer),
        )
        .order_by(Invoice.issued_at.desc())
        .all()
    )
    return [serialize_invoice(inv) for inv in rows]


def manage_list_ledger(db: Session) -> list[LedgerEntryOut]:
    rows = (
        db.query(LedgerEntry)
        .options(joinedload(LedgerEntry.recorder))
        .order_by(LedgerEntry.recorded_at.desc())
        .all()
    )
    return [serialize_ledger(e) for e in rows]


def manage_create_ledger_entry(
    db: Session,
    payload: LedgerEntryCreateRequest,
    actor: User,
    ip_address: str | None = None,
) -> LedgerEntryOut:
    entry = LedgerEntry(
        entry_code=_gen_code("LDG"),
        entry_type=payload.entry_type,
        category=payload.category.strip(),
        description=payload.description.strip(),
        amount=payload.amount,
        reference_code=payload.reference_code.strip() if payload.reference_code else None,
        recorded_by=actor.id,
    )
    db.add(entry)
    db.flush()

    record_audit_log(
        db,
        actor_id=actor.id,
        action="LEDGER_ENTRY_CREATED",
        entity_type="ledger_entry",
        entity_id=str(entry.id),
        after_state={
            "entry_code": entry.entry_code,
            "entry_type": entry.entry_type,
            "amount": str(entry.amount),
        },
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(entry)
    return serialize_ledger(entry)


def get_accounting_summary(db: Session) -> AccountingSummaryOut:
    income = (
        db.query(func.coalesce(func.sum(LedgerEntry.amount), 0))
        .filter(LedgerEntry.entry_type == "income")
        .scalar()
    ) or Decimal("0.00")
    expenses = (
        db.query(func.coalesce(func.sum(LedgerEntry.amount), 0))
        .filter(LedgerEntry.entry_type == "expense")
        .scalar()
    ) or Decimal("0.00")
    pending_count = (
        db.query(func.count(PaymentSubmission.id))
        .filter(PaymentSubmission.status == "pending")
        .scalar()
    ) or 0
    invoices_count = db.query(func.count(Invoice.id)).scalar() or 0

    income_dec = Decimal(str(income))
    expenses_dec = Decimal(str(expenses))
    return AccountingSummaryOut(
        total_income=income_dec,
        total_expenses=expenses_dec,
        net_balance=income_dec - expenses_dec,
        pending_payments_count=pending_count,
        invoices_issued_count=invoices_count,
    )
