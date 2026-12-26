import secrets
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload, selectinload

from app.domains.accounting.summary import PaymentSummary, payment_summaries, payment_summary, require_paid_before_release
from app.domains.audit.service import record_audit_log
from app.domains.catalog.models import InventoryMovement, Part
from app.domains.orders.models import PartOrder, PartOrderItem, PurchaseProgressStage
from app.domains.orders.schemas import (
    PartCheckoutRequest,
    PartOrderItemOut,
    PartOrderOut,
    PartOrderUpdateRequest,
    ProgressStageOut,
    ProgressStageUpdateRequest,
)
from app.domains.sales.models import Reservation
from app.domains.users.models import Customer, User

VEHICLE_STAGE_TEMPLATES = [
    (1, "reservation_locked", "Reservation & Hold Fee Logged", "Sales", "completed"),
    (2, "payment_verified", "Downpayment / Full Payment Verification", "Accounting", "pending"),
    (3, "documentation_lto", "Deed of Sale & LTO Registration", "Sales", "pending"),
    (4, "vehicle_prep", "150-Point PDI, Detailing & Accessory Install", "Inventory", "pending"),
    (5, "unit_released", "Final Handover & Key Release", "Sales", "pending"),
]

ORDER_STAGE_TEMPLATES = [
    (1, "order_placed", "Order Received & Stock Reserved", "Sales", "completed"),
    (2, "payment_verified", "Payment Verification", "Accounting", "pending"),
    (3, "parts_packing", "Warehouse Picking & Quality Check", "Inventory", "pending"),
    (4, "fulfillment_complete", "Ready for Pickup / Dispatched", "Inventory", "pending"),
]


def _gen_order_number() -> str:
    year = datetime.now(timezone.utc).year
    token = secrets.token_hex(3).upper()
    return f"ORD-{year}-{token}"


def _get_or_create_customer(db: Session, user: User) -> Customer:
    if user.user_type != "customer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only customer accounts can place parts orders",
        )
    customer = db.query(Customer).filter(Customer.user_id == user.id).first()
    if not customer:
        customer = Customer(user_id=user.id)
        db.add(customer)
        db.flush()
    return customer


def serialize_stage(s: PurchaseProgressStage) -> ProgressStageOut:
    return ProgressStageOut(
        id=s.id,
        target_type=s.target_type,
        reservation_id=s.reservation_id,
        part_order_id=s.part_order_id,
        step_order=s.step_order,
        stage_key=s.stage_key,
        stage_label=s.stage_label,
        owner_department=s.owner_department,
        status=s.status,
        notes=s.notes,
        updated_by_name=s.updater.full_name if s.updater else None,
        updated_at=s.updated_at,
    )


def serialize_order(o: PartOrder, payment: PaymentSummary) -> PartOrderOut:
    cust_user = o.customer.user if o.customer else None
    stages = sorted(o.progress_stages, key=lambda x: x.step_order)
    return PartOrderOut(
        id=o.id,
        order_number=o.order_number,
        customer_id=o.customer_id,
        customer_name=cust_user.full_name if cust_user else "Unknown Customer",
        customer_email=cust_user.email if cust_user else "",
        customer_phone=cust_user.phone if cust_user else None,
        status=o.status,
        fulfillment_method=o.fulfillment_method,
        shipping_address=o.shipping_address,
        payment_method=o.payment_method,
        total_amount=o.total_amount,
        payment_status=payment.status,
        amount_due=payment.amount_due,
        customer_notes=o.customer_notes,
        staff_notes=o.staff_notes,
        items=[
            PartOrderItemOut(
                id=i.id,
                part_id=i.part_id,
                part_sku=i.part_sku,
                part_name=i.part_name,
                image_url=i.part.image_url if i.part else None,
                unit_price=i.unit_price,
                quantity=i.quantity,
                subtotal=i.subtotal,
            )
            for i in o.items
        ],
        progress_stages=[serialize_stage(s) for s in stages],
        created_at=o.created_at,
    )


def _order_load_options() -> tuple:
    return (
        joinedload(PartOrder.customer).joinedload(Customer.user),
        selectinload(PartOrder.items).joinedload(PartOrderItem.part),
        selectinload(PartOrder.progress_stages).joinedload(PurchaseProgressStage.updater),
    )


def _serialize_orders(db: Session, orders: list[PartOrder]) -> list[PartOrderOut]:
    payments = payment_summaries(db, "part_order", [o.id for o in orders])
    return [serialize_order(o, payments[o.id]) for o in orders]


def _load_order(db: Session, order_id: uuid.UUID, *, lock: bool = False) -> PartOrder:
    if lock:
        db.query(PartOrder.id).filter(PartOrder.id == order_id).with_for_update().first()
    o = (
        db.query(PartOrder)
        .options(*_order_load_options())
        .filter(PartOrder.id == order_id)
        .first()
    )
    if not o:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return o


def checkout_parts_order(
    db: Session,
    payload: PartCheckoutRequest,
    user: User,
    ip_address: str | None = None,
) -> PartOrderOut:
    customer = _get_or_create_customer(db, user)
    if payload.fulfillment_method == "delivery" and not (payload.shipping_address and payload.shipping_address.strip()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Shipping address is required for delivery orders",
        )

    order_number = _gen_order_number()
    total_amount = Decimal("0.00")
    line_items: list[PartOrderItem] = []

    # Lock parts in a stable order so simultaneous checkouts cannot oversell or deadlock.
    for item in sorted(payload.items, key=lambda i: i.part_id):
        part = (
            db.query(Part)
            .filter(Part.id == item.part_id, Part.is_active.is_(True))
            .with_for_update()
            .first()
        )
        if not part:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or more parts are unavailable")
        if part.stock_quantity < item.quantity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for {part.name} ({part.stock_quantity} available)",
            )

        prev_stock = part.stock_quantity
        part.stock_quantity = prev_stock - item.quantity
        subtotal = part.price * item.quantity
        total_amount += subtotal

        line_items.append(
            PartOrderItem(
                part_id=part.id,
                part_sku=part.sku,
                part_name=part.name,
                unit_price=part.price,
                quantity=item.quantity,
                subtotal=subtotal,
            )
        )

        db.add(
            InventoryMovement(
                item_type="part",
                part_id=part.id,
                movement_type="sale",
                quantity_delta=-item.quantity,
                previous_stock=prev_stock,
                new_stock=part.stock_quantity,
                notes=f"Customer order {order_number}",
                performed_by=user.id,
            )
        )

    order = PartOrder(
        order_number=order_number,
        customer_id=customer.id,
        status="pending",
        fulfillment_method=payload.fulfillment_method,
        shipping_address=(
            payload.shipping_address.strip() if payload.fulfillment_method == "delivery" else None
        ),
        payment_method=payload.payment_method,
        total_amount=total_amount,
        customer_notes=payload.customer_notes,
    )
    order.items = line_items
    db.add(order)
    db.flush()

    for step_order, key, label, dept, init_status in ORDER_STAGE_TEMPLATES:
        db.add(
            PurchaseProgressStage(
                target_type="part_order",
                part_order_id=order.id,
                step_order=step_order,
                stage_key=key,
                stage_label=label,
                owner_department=dept,
                status=init_status,
            )
        )

    record_audit_log(
        db,
        actor_id=user.id,
        action="PART_ORDER_CREATED",
        entity_type="part_order",
        entity_id=str(order.id),
        after_state={"order_number": order.order_number, "total_amount": str(order.total_amount)},
        ip_address=ip_address,
    )
    db.commit()
    return _serialize_orders(db, [_load_order(db, order.id)])[0]


def list_customer_orders(db: Session, user: User) -> list[PartOrderOut]:
    customer = _get_or_create_customer(db, user)
    orders = (
        db.query(PartOrder)
        .options(*_order_load_options())
        .filter(PartOrder.customer_id == customer.id)
        .order_by(PartOrder.created_at.desc())
        .all()
    )
    return _serialize_orders(db, orders)


def ensure_reservation_stages(
    db: Session, reservation_ids: list[uuid.UUID]
) -> dict[uuid.UUID, list[PurchaseProgressStage]]:
    """Load progress stages per reservation, adding them where missing. Does not commit."""

    def load() -> dict[uuid.UUID, list[PurchaseProgressStage]]:
        grouped: dict[uuid.UUID, list[PurchaseProgressStage]] = {rid: [] for rid in reservation_ids}
        rows = (
            db.query(PurchaseProgressStage)
            .options(joinedload(PurchaseProgressStage.updater))
            .filter(PurchaseProgressStage.reservation_id.in_(reservation_ids))
            .order_by(PurchaseProgressStage.step_order.asc())
            .all()
        )
        for stage in rows:
            grouped[stage.reservation_id].append(stage)
        return grouped

    if not reservation_ids:
        return {}
    stages = load()
    if any(not s for s in stages.values()):
        # Lock the reservations so two simultaneous requests cannot both add stages.
        db.query(Reservation.id).filter(Reservation.id.in_(reservation_ids)).order_by(
            Reservation.id
        ).with_for_update().all()
        stages = load()
        for reservation_id in (rid for rid, s in stages.items() if not s):
            for step_order, key, label, dept, init_status in VEHICLE_STAGE_TEMPLATES:
                db.add(
                    PurchaseProgressStage(
                        target_type="reservation",
                        reservation_id=reservation_id,
                        step_order=step_order,
                        stage_key=key,
                        stage_label=label,
                        owner_department=dept,
                        status=init_status,
                    )
                )
        db.flush()
        stages = load()
    return stages


def get_or_init_reservation_progress(
    db: Session, reservation_id: uuid.UUID, user: User
) -> list[ProgressStageOut]:
    res = (
        db.query(Reservation)
        .options(joinedload(Reservation.customer))
        .filter(Reservation.id == reservation_id)
        .first()
    )
    if not res or (user.user_type != "employee" and res.customer.user_id != user.id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found")
    stages = ensure_reservation_stages(db, [reservation_id])[reservation_id]
    db.commit()
    return [serialize_stage(s) for s in stages]


def manage_list_part_orders(db: Session, status_filter: str | None = None) -> list[PartOrderOut]:
    query = db.query(PartOrder).options(*_order_load_options())
    if status_filter:
        query = query.filter(PartOrder.status == status_filter)
    orders = query.order_by(PartOrder.created_at.desc()).all()
    return _serialize_orders(db, orders)


def _restore_order_stock(db: Session, order: PartOrder, actor_id: uuid.UUID) -> None:
    for item in sorted((i for i in order.items if i.part_id), key=lambda i: i.part_id):
        part = (
            db.query(Part)
            .filter(Part.id == item.part_id)
            .populate_existing()
            .with_for_update()
            .first()
        )
        if not part:
            continue
        prev = part.stock_quantity
        part.stock_quantity = prev + item.quantity
        db.add(
            InventoryMovement(
                item_type="part",
                part_id=part.id,
                movement_type="adjustment",
                quantity_delta=item.quantity,
                previous_stock=prev,
                new_stock=part.stock_quantity,
                notes=f"Restored from cancelled order {order.order_number}",
                performed_by=actor_id,
            )
        )
        # The session does not autoflush; persist before the same part is read again.
        db.flush()


def cancel_customer_order(
    db: Session, order_id: uuid.UUID, user: User, ip_address: str | None = None
) -> PartOrderOut:
    customer = _get_or_create_customer(db, user)
    order = _load_order(db, order_id, lock=True)
    if order.customer_id != customer.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    if order.status not in {"pending", "confirmed"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"This order is already {order.status} and can no longer be cancelled online",
        )
    if payment_summary(db, "part_order", order.id).status == "verified":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This order is already paid. Please contact CARPESO to cancel it and arrange a refund.",
        )

    prev_status = order.status
    _restore_order_stock(db, order, user.id)
    order.status = "cancelled"
    record_audit_log(
        db,
        actor_id=user.id,
        action="PART_ORDER_CANCELLED_BY_CUSTOMER",
        entity_type="part_order",
        entity_id=str(order.id),
        before_state={"status": prev_status},
        after_state={"order_number": order.order_number, "status": "cancelled"},
        ip_address=ip_address,
    )
    db.commit()
    return _serialize_orders(db, [_load_order(db, order.id)])[0]


def manage_update_part_order(
    db: Session,
    order_id: uuid.UUID,
    payload: PartOrderUpdateRequest,
    actor: User,
    ip_address: str | None = None,
) -> PartOrderOut:
    order = _load_order(db, order_id, lock=True)
    before = {"status": order.status}

    if payload.staff_notes is not None:
        order.staff_notes = payload.staff_notes

    if payload.status and payload.status != order.status:
        # Stock was restored or released, so reopening would leave inventory wrong
        if order.status in {"cancelled", "completed"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"This order is already {order.status} and cannot be changed",
            )
        if payload.status == "cancelled":
            _restore_order_stock(db, order, actor.id)
        order.status = payload.status

        # Sync order progress stages automatically when order status advances
        stage_map = {s.stage_key: s for s in order.progress_stages}
        # Confirming an order is not proof of payment: only Accounting's verification, or the
        # final release (cash on pickup), completes the payment step.
        is_paid = payload.status == "completed" or (
            payment_summary(db, "part_order", order.id).status == "verified"
        )
        if (
            is_paid
            and payload.status in {"confirmed", "preparing", "ready", "completed"}
            and "payment_verified" in stage_map
        ):
            stage_map["payment_verified"].status = "completed"
            stage_map["payment_verified"].updated_by = actor.id
        if payload.status in {"preparing", "ready", "completed"} and "parts_packing" in stage_map:
            stage_map["parts_packing"].status = "in_progress" if payload.status == "preparing" else "completed"
            stage_map["parts_packing"].updated_by = actor.id
        if payload.status in {"ready", "completed"} and "fulfillment_complete" in stage_map:
            stage_map["fulfillment_complete"].status = "completed"
            stage_map["fulfillment_complete"].updated_by = actor.id

    record_audit_log(
        db,
        actor_id=actor.id,
        action="PART_ORDER_UPDATED",
        entity_type="part_order",
        entity_id=str(order.id),
        before_state=before,
        after_state={"order_number": order.order_number, "status": order.status},
        ip_address=ip_address,
    )
    db.commit()
    return _serialize_orders(db, [_load_order(db, order.id)])[0]


def manage_update_progress_stage(
    db: Session,
    stage_id: uuid.UUID,
    payload: ProgressStageUpdateRequest,
    actor: User,
    ip_address: str | None = None,
) -> ProgressStageOut:
    stage = (
        db.query(PurchaseProgressStage)
        .options(joinedload(PurchaseProgressStage.updater))
        .filter(PurchaseProgressStage.id == stage_id)
        .first()
    )
    if not stage:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Progress stage not found")

    user_perms = {p.code for r in actor.roles for p in r.permissions}
    is_super = any(r.name == "Superadmin" for r in actor.roles)

    if not is_super:
        if stage.owner_department == "Inventory" and "progress:update_prep" not in user_perms:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Requires progress:update_prep")
        if stage.owner_department == "Sales" and "progress:update_sales" not in user_perms:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Requires progress:update_sales")
        if stage.owner_department == "Accounting" and not (
            {"payments:verify", "progress:update_sales"} & user_perms
        ):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Requires payments:verify")

    if stage.stage_key == "unit_released" and stage.reservation_id and payload.status != "pending":
        require_paid_before_release(db, stage.reservation_id)

    before = {"status": stage.status, "notes": stage.notes}
    stage.status = payload.status
    if payload.notes is not None:
        stage.notes = payload.notes
    stage.updated_by = actor.id

    record_audit_log(
        db,
        actor_id=actor.id,
        action="PROGRESS_STAGE_UPDATED",
        entity_type="purchase_progress",
        entity_id=str(stage.id),
        before_state=before,
        after_state={"stage_key": stage.stage_key, "status": stage.status},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(stage)
    return serialize_stage(stage)
