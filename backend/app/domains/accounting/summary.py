import uuid
from dataclasses import dataclass
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.domains.accounting.models import PaymentSubmission
from app.domains.catalog.models import Vehicle
from app.domains.orders.models import PartOrder
from app.domains.sales.models import Reservation

ZERO = Decimal("0.00")


def next_reservation_payment(price: Decimal, fee: Decimal, paid: Decimal) -> tuple[str, Decimal]:
    """The hold fee comes first and counts toward the price; the rest is the balance."""
    fee = min(fee, price)
    if paid < fee:
        return "reservation_fee", fee - paid
    return "balance", max(price - paid, ZERO)


@dataclass(frozen=True)
class PaymentSummary:
    # unpaid | pending | rejected | partially_paid | verified (nothing left to pay)
    status: str = "unpaid"
    amount_paid: Decimal = ZERO  # verified payments only
    amount_due: Decimal = ZERO  # what the customer should pay next
    balance: Decimal = ZERO  # everything still unpaid
    payment_for: str = "full"  # reservation_fee | balance | full


def _summarize(
    target_type: str, total: Decimal, fee: Decimal, payments: list[tuple[str, Decimal]]
) -> PaymentSummary:
    latest = payments[-1][0] if payments else "unpaid"
    paid = sum((amount for status, amount in payments if status == "verified"), ZERO)

    if target_type == "part_order":
        # A parts order is settled with one verified payment
        if any(status == "verified" for status, _ in payments):
            return PaymentSummary("verified", paid)
        return PaymentSummary(latest, paid, total, total)

    if paid > 0 and paid >= total:
        return PaymentSummary("verified", paid, payment_for="balance")
    payment_for, due = next_reservation_payment(total, fee, paid)
    status = "partially_paid" if latest == "verified" else latest
    return PaymentSummary(status, paid, due, max(total - paid, ZERO), payment_for)


def payment_summaries(
    db: Session, target_type: str, target_ids: list[uuid.UUID]
) -> dict[uuid.UUID, PaymentSummary]:
    """Payment state per reservation / part order, shared by both portals."""
    if not target_ids:
        return {}

    if target_type == "reservation":
        column = PaymentSubmission.reservation_id
        totals = (
            db.query(Reservation.id, func.coalesce(Vehicle.price, 0), Reservation.reservation_fee)
            .outerjoin(Vehicle, Vehicle.id == Reservation.vehicle_id)
            .filter(Reservation.id.in_(target_ids))
        )
    else:
        column = PaymentSubmission.part_order_id
        totals = db.query(PartOrder.id, PartOrder.total_amount, PartOrder.total_amount).filter(
            PartOrder.id.in_(target_ids)
        )

    payments: dict[uuid.UUID, list[tuple[str, Decimal]]] = {target_id: [] for target_id in target_ids}
    rows = (
        db.query(column, PaymentSubmission.status, PaymentSubmission.amount)
        .filter(column.in_(target_ids))
        .order_by(PaymentSubmission.created_at.asc())
        .all()
    )
    for target_id, payment_status, amount in rows:
        payments[target_id].append((payment_status, amount))
    return {
        target_id: _summarize(target_type, Decimal(total), Decimal(fee), payments[target_id])
        for target_id, total, fee in totals.all()
    }


def payment_summary(db: Session, target_type: str, target_id: uuid.UUID) -> PaymentSummary:
    return payment_summaries(db, target_type, [target_id])[target_id]


def require_paid_before_release(db: Session, reservation_id: uuid.UUID) -> None:
    summary = payment_summary(db, "reservation", reservation_id)
    if summary.status != "verified":
        raise HTTPException(
            status_code=409,
            detail=(
                f"This vehicle cannot be released yet. PHP {summary.balance:,.2f} is still unpaid or waiting for "
                "Accounting to verify it."
            ),
        )
