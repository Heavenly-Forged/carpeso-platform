import uuid
from dataclasses import dataclass
from decimal import Decimal

from sqlalchemy.orm import Session

from app.domains.accounting.models import PaymentSubmission


@dataclass(frozen=True)
class PaymentSummary:
    status: str = "unpaid"  # unpaid | pending | rejected | verified
    amount_paid: Decimal = Decimal("0.00")

    def amount_due(self, total: Decimal) -> Decimal:
        # Accounting settles a transaction with a single verified payment.
        return Decimal("0.00") if self.status == "verified" else total


def payment_summaries(
    db: Session, target_type: str, target_ids: list[uuid.UUID]
) -> dict[uuid.UUID, PaymentSummary]:
    """Payment state per reservation / part order, shared by both portals."""
    result = {target_id: PaymentSummary() for target_id in target_ids}
    if not target_ids:
        return result

    column = (
        PaymentSubmission.reservation_id if target_type == "reservation" else PaymentSubmission.part_order_id
    )
    rows = (
        db.query(column, PaymentSubmission.status, PaymentSubmission.amount)
        .filter(column.in_(target_ids))
        .order_by(PaymentSubmission.created_at.asc())
        .all()
    )
    for target_id, payment_status, amount in rows:
        if result[target_id].status != "verified":
            paid = amount if payment_status == "verified" else Decimal("0.00")
            result[target_id] = PaymentSummary(status=payment_status, amount_paid=paid)
    return result


def payment_summary(db: Session, target_type: str, target_id: uuid.UUID) -> PaymentSummary:
    return payment_summaries(db, target_type, [target_id])[target_id]
