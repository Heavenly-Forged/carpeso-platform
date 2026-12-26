import secrets
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.domains.accounting.models import Invoice, LedgerEntry, PaymentSubmission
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
from app.domains.accounting.summary import ZERO, next_reservation_payment, payment_summary
from app.core.dependencies import get_user_permission_codes
from app.domains.audit.service import record_audit_log
from app.domains.files.models import StoredFile
from app.domains.files.service import PROOF_TYPES, store_upload
from app.domains.orders.models import PartOrder, PurchaseProgressStage
from app.domains.orders.service import ensure_reservation_stages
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


def serialize_proof_file(f: StoredFile) -> ProofFileOut:
    return ProofFileOut(id=f.id, filename=f.filename, content_type=f.content_type, size_bytes=f.size_bytes)


def serialize_payments(db: Session, rows: list[PaymentSubmission]) -> list[PaymentSubmissionOut]:
    reservation_ids = {p.reservation_id for p in rows if p.reservation_id}
    verified = (
        db.query(PaymentSubmission.reservation_id, PaymentSubmission.amount, PaymentSubmission.verified_at)
        .filter(PaymentSubmission.reservation_id.in_(reservation_ids), PaymentSubmission.status == "verified")
        .all()
        if reservation_ids
        else []
    )

    def paid_before(p: PaymentSubmission) -> Decimal:
        # A reviewed payment keeps showing what was due when it was reviewed
        return sum(
            (
                amount
                for reservation_id, amount, verified_at in verified
                if reservation_id == p.reservation_id
                and (p.status == "pending" or (verified_at and p.verified_at and verified_at < p.verified_at))
            ),
            ZERO,
        )

    return [_serialize_payment(p, paid_before(p)) for p in rows]


def serialize_payment(db: Session, p: PaymentSubmission) -> PaymentSubmissionOut:
    return serialize_payments(db, [p])[0]


def _serialize_payment(p: PaymentSubmission, paid_before: Decimal) -> PaymentSubmissionOut:
    cust_user = p.customer.user if p.customer else None
    target_code, target_label, target_status, expected_amount = "", "", None, None
    payment_for, remaining_total = "full", None
    if p.target_type == "reservation" and p.reservation:
        vehicle = p.reservation.vehicle
        target_code = p.reservation.reference_code
        target_status = p.reservation.status
        if vehicle:
            target_label = f"{vehicle.year} {vehicle.brand} {vehicle.model}"
            payment_for, expected_amount = next_reservation_payment(
                vehicle.price, p.reservation.reservation_fee, paid_before
            )
            remaining_total = max(vehicle.price - paid_before, ZERO)
            if payment_for == "reservation_fee" and p.amount >= remaining_total:
                # The customer paid the whole price in one go
                payment_for, expected_amount = "full", remaining_total
    elif p.target_type == "part_order" and p.part_order:
        target_code = p.part_order.order_number
        target_status = p.part_order.status
        target_label = ", ".join(f"{i.quantity}x {i.part_name}" for i in p.part_order.items)
        expected_amount = remaining_total = p.part_order.total_amount

    return PaymentSubmissionOut(
        id=p.id,
        reference_number=p.reference_number,
        target_type=p.target_type,
        reservation_id=p.reservation_id,
        part_order_id=p.part_order_id,
        target_code=target_code,
        target_label=target_label,
        target_status=target_status,
        payment_for=payment_for,
        expected_amount=expected_amount,
        remaining_total=remaining_total,
        customer_id=p.customer_id,
        customer_name=cust_user.full_name if cust_user else "Unknown Customer",
        customer_email=cust_user.email if cust_user else "",
        customer_phone=cust_user.phone if cust_user else None,
        amount=p.amount,
        payment_method=p.payment_method,
        payment_date=p.payment_date,
        proof_url=p.proof_url,
        proof_file=serialize_proof_file(p.proof_file) if p.proof_file else None,
        notes=p.notes,
        status=p.status,
        review_notes=p.review_notes,
        verifier_name=p.verifier.full_name if p.verifier else None,
        verified_at=p.verified_at,
        created_at=p.created_at,
        updated_at=p.updated_at,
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


def _payment_load_options() -> tuple:
    return (
        joinedload(PaymentSubmission.customer).joinedload(Customer.user),
        joinedload(PaymentSubmission.reservation).joinedload(Reservation.vehicle),
        joinedload(PaymentSubmission.part_order).selectinload(PartOrder.items),
        joinedload(PaymentSubmission.proof_file),
        joinedload(PaymentSubmission.verifier),
    )


def _load_payment(db: Session, payment_id: uuid.UUID, *, lock: bool = False) -> PaymentSubmission:
    if lock:
        # Serialise customer edits against staff review of the same submission.
        db.query(PaymentSubmission.id).filter(PaymentSubmission.id == payment_id).with_for_update().first()
    p = (
        db.query(PaymentSubmission)
        .options(*_payment_load_options())
        .filter(PaymentSubmission.id == payment_id)
        .first()
    )
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment submission not found")
    return p


def _check_payment_details(db: Session, payload: PaymentDetailsRequest, user: User) -> None:
    # One day of leeway: the customer's local date can be ahead of the server's UTC date.
    if payload.payment_date and payload.payment_date > datetime.now(timezone.utc).date() + timedelta(days=1):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Payment date cannot be in the future")
    if payload.proof_file_id:
        stored = db.query(StoredFile).filter(StoredFile.id == payload.proof_file_id).first()
        if not stored or stored.purpose != "payment_proof" or stored.uploaded_by != user.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Uploaded proof file not found")
    elif not payload.proof_url and payload.payment_method in {"bank_transfer", "gcash"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Attach a receipt file or a receipt link for online payments",
        )


def upload_payment_proof(db: Session, file: UploadFile, user: User) -> ProofFileOut:
    _get_or_create_customer(db, user)
    stored = store_upload(db, file, purpose="payment_proof", allowed_types=PROOF_TYPES, user_id=user.id)
    db.commit()
    return serialize_proof_file(stored)


def get_payment_proof_file(db: Session, payment_id: uuid.UUID, user: User) -> StoredFile:
    p = _load_payment(db, payment_id)
    is_owner = p.customer is not None and p.customer.user_id == user.id
    is_reviewer = (
        "payments:verify" in get_user_permission_codes(user) or "Superadmin" in {r.name for r in user.roles}
    )
    if not (is_owner or is_reviewer) or not p.proof_file:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment proof not found")
    return p.proof_file


def update_customer_payment(
    db: Session,
    payment_id: uuid.UUID,
    payload: PaymentDetailsRequest,
    user: User,
    ip_address: str | None = None,
) -> PaymentSubmissionOut:
    customer = _get_or_create_customer(db, user)
    p = _load_payment(db, payment_id, lock=True)
    if p.customer_id != customer.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment submission not found")
    if p.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "This payment is already verified and can no longer be changed"
                if p.status == "verified"
                else "This proof was rejected. Submit a new one instead."
            ),
        )
    _check_payment_details(db, payload, user)

    def snapshot() -> dict:
        return {
            "reference_number": p.reference_number,
            "amount": str(p.amount),
            "payment_method": p.payment_method,
            "proof_file_id": str(p.proof_file_id) if p.proof_file_id else None,
            "proof_url": p.proof_url,
        }

    before = snapshot()
    p.reference_number = payload.reference_number
    p.amount = payload.amount
    p.payment_method = payload.payment_method
    p.payment_date = payload.payment_date
    p.proof_url = payload.proof_url
    p.proof_file_id = payload.proof_file_id
    p.notes = payload.notes
    p.updated_at = datetime.now(timezone.utc)

    record_audit_log(
        db,
        actor_id=user.id,
        action="PAYMENT_PROOF_UPDATED",
        entity_type="payment_submission",
        entity_id=str(p.id),
        before_state=before,
        after_state=snapshot(),
        ip_address=ip_address,
    )
    db.commit()
    return serialize_payment(db, _load_payment(db, p.id))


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
        # Locking the transaction row stops a double click creating two submissions.
        res = db.query(Reservation).filter(Reservation.id == payload.reservation_id).with_for_update().first()
        if not res or res.customer_id != customer.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found")
        target_id, target_code, target_status = res.id, res.reference_code, res.status
    else:
        if not payload.part_order_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="part_order_id is required")
        order = db.query(PartOrder).filter(PartOrder.id == payload.part_order_id).with_for_update().first()
        if not order or order.customer_id != customer.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Part order not found")
        target_id, target_code, target_status = order.id, order.order_number, order.status

    if target_status in {"cancelled", "rejected"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"This transaction is {target_status} and can no longer be paid",
        )

    current = payment_summary(db, payload.target_type, target_id)
    if current.status == "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A payment proof is already awaiting review. Edit that submission instead of sending another.",
        )
    if current.status == "verified":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This transaction is already fully paid. Contact Accounting for adjustments.",
        )

    _check_payment_details(db, payload, user)
    payment = PaymentSubmission(
        reference_number=payload.reference_number,
        target_type=payload.target_type,
        reservation_id=payload.reservation_id if payload.target_type == "reservation" else None,
        part_order_id=payload.part_order_id if payload.target_type == "part_order" else None,
        customer_id=customer.id,
        amount=payload.amount,
        payment_method=payload.payment_method,
        payment_date=payload.payment_date,
        proof_url=payload.proof_url,
        proof_file_id=payload.proof_file_id,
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
    return serialize_payment(db, _load_payment(db, payment.id))


def list_customer_accounting(db: Session, user: User) -> dict:
    customer = _get_or_create_customer(db, user)
    payments = (
        db.query(PaymentSubmission)
        .options(*_payment_load_options())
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
        "payments": serialize_payments(db, payments),
        "invoices": [serialize_invoice(inv) for inv in invoices],
    }


def manage_list_payments(db: Session, status_filter: str | None = None) -> list[PaymentSubmissionOut]:
    query = db.query(PaymentSubmission).options(*_payment_load_options())
    if status_filter:
        query = query.filter(PaymentSubmission.status == status_filter)
    rows = query.order_by(PaymentSubmission.created_at.desc()).all()
    return serialize_payments(db, rows)


def manage_review_payment(
    db: Session,
    payment_id: uuid.UUID,
    payload: PaymentReviewRequest,
    actor: User,
    ip_address: str | None = None,
) -> PaymentSubmissionOut:
    p = _load_payment(db, payment_id, lock=True)
    if p.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Payment has already been {p.status}",
        )
    if payload.expected_updated_at and payload.expected_updated_at != p.updated_at:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The customer changed this payment proof while you were reviewing it. Check the updated details.",
        )
    if payload.status == "verified":
        target = p.reservation if p.target_type == "reservation" else p.part_order
        if target is not None:
            # Hold the transaction row so it cannot be cancelled while being verified
            model = type(target)
            db.query(model.id).filter(model.id == target.id).with_for_update().first()
            db.refresh(target, attribute_names=["status"])
        if target is not None and target.status in {"cancelled", "rejected"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"This transaction is {target.status}, so its payment cannot be verified. Reject it and "
                "arrange a refund with the customer if money was received.",
            )
        if target is not None and payment_summary(db, p.target_type, target.id).status == "verified":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This transaction is already fully paid",
            )

    p.status = payload.status
    p.review_notes = payload.review_notes
    p.verified_by = actor.id
    p.verified_at = p.updated_at = datetime.now(timezone.utc)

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
            ensure_reservation_stages(db, [p.reservation_id])
            stage = (
                db.query(PurchaseProgressStage)
                .filter(
                    PurchaseProgressStage.reservation_id == p.reservation_id,
                    PurchaseProgressStage.stage_key == "payment_verified",
                )
                .first()
            )
            if stage:
                db.flush()  # include this payment in the summary
                summary = payment_summary(db, "reservation", p.reservation_id)
                if summary.status == "verified":
                    stage.status = "completed"
                    stage.notes = f"Fully paid. Last payment verified via {inv_number} (Ref: {p.reference_number})"
                else:
                    stage.status = "in_progress"
                    stage.notes = f"PHP {summary.amount_paid:,.2f} verified, PHP {summary.balance:,.2f} balance remaining"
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
    return serialize_payment(db, _load_payment(db, p.id))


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
