import uuid
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class PartOrder(Base):
    __tablename__ = "part_orders"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_number: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    customer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("customers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    status: Mapped[str] = mapped_column(
        String(30), index=True, default="pending", nullable=False
    )  # pending | confirmed | preparing | ready | completed | cancelled
    fulfillment_method: Mapped[str] = mapped_column(
        String(30), default="pickup", nullable=False
    )  # pickup | delivery
    shipping_address: Mapped[str | None] = mapped_column(Text, nullable=True)
    payment_method: Mapped[str] = mapped_column(
        String(30), default="bank_transfer", nullable=False
    )  # cash | bank_transfer | gcash
    total_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    customer_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    staff_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    customer = relationship("Customer")
    items: Mapped[list["PartOrderItem"]] = relationship(
        "PartOrderItem", back_populates="order", cascade="all, delete-orphan"
    )
    progress_stages: Mapped[list["PurchaseProgressStage"]] = relationship(
        "PurchaseProgressStage",
        back_populates="part_order",
        cascade="all, delete-orphan",
        order_by="PurchaseProgressStage.step_order",
    )


class PartOrderItem(Base):
    __tablename__ = "part_order_items"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("part_orders.id", ondelete="CASCADE"), index=True, nullable=False
    )
    part_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("parts.id", ondelete="SET NULL"), nullable=True
    )
    part_sku: Mapped[str] = mapped_column(String(50), nullable=False)
    part_name: Mapped[str] = mapped_column(String(150), nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    subtotal: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)

    order: Mapped["PartOrder"] = relationship("PartOrder", back_populates="items")
    part = relationship("Part")


class PurchaseProgressStage(Base):
    __tablename__ = "purchase_progress_stages"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    target_type: Mapped[str] = mapped_column(String(30), index=True, nullable=False)  # reservation | part_order
    reservation_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("reservations.id", ondelete="CASCADE"), index=True, nullable=True
    )
    part_order_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("part_orders.id", ondelete="CASCADE"), index=True, nullable=True
    )
    step_order: Mapped[int] = mapped_column(Integer, nullable=False)
    stage_key: Mapped[str] = mapped_column(String(50), nullable=False)
    stage_label: Mapped[str] = mapped_column(String(120), nullable=False)
    owner_department: Mapped[str] = mapped_column(String(40), nullable=False)  # Sales | Accounting | Inventory
    status: Mapped[str] = mapped_column(
        String(30), default="pending", nullable=False
    )  # pending | in_progress | completed
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    part_order: Mapped["PartOrder | None"] = relationship("PartOrder", back_populates="progress_stages")
    updater = relationship("User", foreign_keys=[updated_by])
