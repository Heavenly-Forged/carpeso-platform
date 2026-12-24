import secrets
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.domains.audit.service import record_audit_log
from app.domains.catalog.models import InventoryMovement, Vehicle
from app.domains.sales.models import Appointment, Reservation
from app.domains.sales.schemas import (
    AppointmentCreateRequest,
    AppointmentManageUpdateRequest,
    AppointmentOut,
    ReservationCreateRequest,
    ReservationManageUpdateRequest,
    ReservationOut,
    SalesStaffOut,
)
from app.domains.users.models import Customer, Role, User


def _gen_ref(prefix: str) -> str:
    year = datetime.now(timezone.utc).year
    token = secrets.token_hex(3).upper()
    return f"{prefix}-{year}-{token}"


def _get_or_create_customer(db: Session, user: User) -> Customer:
    if user.user_type != "customer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only customer accounts can submit reservations or test-drive bookings",
        )
    customer = db.query(Customer).filter(Customer.user_id == user.id).first()
    if not customer:
        customer = Customer(user_id=user.id)
        db.add(customer)
        db.flush()
    return customer


def serialize_reservation(r: Reservation) -> ReservationOut:
    cust_user = r.customer.user if r.customer else None
    veh = r.vehicle
    primary_img = None
    if veh and veh.images:
        sorted_imgs = sorted(veh.images, key=lambda i: (not i.is_primary, i.sort_order))
        primary_img = sorted_imgs[0].image_url

    return ReservationOut(
        id=r.id,
        reference_code=r.reference_code,
        customer_id=r.customer_id,
        customer_name=cust_user.full_name if cust_user else "Unknown Customer",
        customer_email=cust_user.email if cust_user else "",
        customer_phone=cust_user.phone if cust_user else None,
        vehicle_id=r.vehicle_id,
        vehicle_sku=veh.sku if veh else "",
        vehicle_label=f"{veh.year} {veh.brand} {veh.model}" if veh else "Vehicle",
        vehicle_price=veh.price if veh else Decimal("0.00"),
        vehicle_image=primary_img,
        status=r.status,
        reservation_fee=r.reservation_fee,
        preferred_payment_method=r.preferred_payment_method,
        customer_notes=r.customer_notes,
        sales_notes=r.sales_notes,
        assigned_to=r.assigned_to,
        assignee_name=r.assignee.full_name if r.assignee else None,
        created_at=r.created_at,
    )


def serialize_appointment(a: Appointment) -> AppointmentOut:
    cust_user = a.customer.user if a.customer else None
    veh = a.vehicle
    return AppointmentOut(
        id=a.id,
        reference_code=a.reference_code,
        customer_id=a.customer_id,
        customer_name=cust_user.full_name if cust_user else "Unknown Customer",
        customer_email=cust_user.email if cust_user else "",
        customer_phone=cust_user.phone if cust_user else None,
        vehicle_id=a.vehicle_id,
        vehicle_sku=veh.sku if veh else "",
        vehicle_label=f"{veh.year} {veh.brand} {veh.model}" if veh else "Vehicle",
        appointment_type=a.appointment_type,
        scheduled_at=a.scheduled_at,
        status=a.status,
        customer_notes=a.customer_notes,
        sales_notes=a.sales_notes,
        assigned_to=a.assigned_to,
        assignee_name=a.assignee.full_name if a.assignee else None,
        created_at=a.created_at,
    )


def _load_reservation(db: Session, res_id: uuid.UUID) -> Reservation:
    r = (
        db.query(Reservation)
        .options(
            joinedload(Reservation.customer).joinedload(Customer.user),
            joinedload(Reservation.vehicle).joinedload(Vehicle.images),
            joinedload(Reservation.assignee),
        )
        .filter(Reservation.id == res_id)
        .first()
    )
    if not r:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found")
    return r


def _load_appointment(db: Session, apt_id: uuid.UUID) -> Appointment:
    a = (
        db.query(Appointment)
        .options(
            joinedload(Appointment.customer).joinedload(Customer.user),
            joinedload(Appointment.vehicle),
            joinedload(Appointment.assignee),
        )
        .filter(Appointment.id == apt_id)
        .first()
    )
    if not a:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")
    return a


def create_customer_reservation(
    db: Session,
    payload: ReservationCreateRequest,
    user: User,
    ip_address: str | None = None,
) -> ReservationOut:
    customer = _get_or_create_customer(db, user)
    vehicle = db.query(Vehicle).filter(Vehicle.id == payload.vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")

    if vehicle.status != "available":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Vehicle is currently '{vehicle.status}' and cannot be reserved",
        )

    reservation = Reservation(
        reference_code=_gen_ref("RSV"),
        customer_id=customer.id,
        vehicle_id=vehicle.id,
        status="pending",
        reservation_fee=Decimal("10000.00"),
        preferred_payment_method=payload.preferred_payment_method,
        customer_notes=payload.customer_notes,
    )
    db.add(reservation)
    db.flush()

    # Lock vehicle immediately so another customer cannot double-reserve it
    vehicle.status = "reserved"

    record_audit_log(
        db,
        actor_id=user.id,
        action="RESERVATION_CREATED",
        entity_type="reservation",
        entity_id=str(reservation.id),
        after_state={
            "reference_code": reservation.reference_code,
            "vehicle_sku": vehicle.sku,
            "payment_method": reservation.preferred_payment_method,
        },
        ip_address=ip_address,
    )
    db.commit()
    return serialize_reservation(_load_reservation(db, reservation.id))


def create_customer_appointment(
    db: Session,
    payload: AppointmentCreateRequest,
    user: User,
    ip_address: str | None = None,
) -> AppointmentOut:
    customer = _get_or_create_customer(db, user)
    vehicle = db.query(Vehicle).filter(Vehicle.id == payload.vehicle_id).first()
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")

    if vehicle.status == "sold":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Vehicle has already been sold")

    appointment = Appointment(
        reference_code=_gen_ref("APT"),
        customer_id=customer.id,
        vehicle_id=vehicle.id,
        appointment_type=payload.appointment_type,
        scheduled_at=payload.scheduled_at,
        status="pending",
        customer_notes=payload.customer_notes,
    )
    db.add(appointment)
    db.flush()

    record_audit_log(
        db,
        actor_id=user.id,
        action="APPOINTMENT_CREATED",
        entity_type="appointment",
        entity_id=str(appointment.id),
        after_state={
            "reference_code": appointment.reference_code,
            "vehicle_sku": vehicle.sku,
            "type": appointment.appointment_type,
            "scheduled_at": appointment.scheduled_at.isoformat(),
        },
        ip_address=ip_address,
    )
    db.commit()
    return serialize_appointment(_load_appointment(db, appointment.id))


def list_customer_bookings(db: Session, user: User) -> dict:
    customer = _get_or_create_customer(db, user)
    reservations = (
        db.query(Reservation)
        .options(
            joinedload(Reservation.customer).joinedload(Customer.user),
            joinedload(Reservation.vehicle).joinedload(Vehicle.images),
            joinedload(Reservation.assignee),
        )
        .filter(Reservation.customer_id == customer.id)
        .order_by(Reservation.created_at.desc())
        .all()
    )
    appointments = (
        db.query(Appointment)
        .options(
            joinedload(Appointment.customer).joinedload(Customer.user),
            joinedload(Appointment.vehicle),
            joinedload(Appointment.assignee),
        )
        .filter(Appointment.customer_id == customer.id)
        .order_by(Appointment.scheduled_at.desc())
        .all()
    )
    return {
        "reservations": [serialize_reservation(r) for r in reservations],
        "appointments": [serialize_appointment(a) for a in appointments],
    }


def cancel_customer_reservation(
    db: Session,
    res_id: uuid.UUID,
    user: User,
    ip_address: str | None = None,
) -> ReservationOut:
    customer = _get_or_create_customer(db, user)
    r = _load_reservation(db, res_id)
    if r.customer_id != customer.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your reservation")
    if r.status not in {"pending", "confirmed"}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot cancel this reservation")

    prev = r.status
    r.status = "cancelled"
    if r.vehicle and r.vehicle.status == "reserved":
        r.vehicle.status = "available"

    record_audit_log(
        db,
        actor_id=user.id,
        action="RESERVATION_CANCELLED_BY_CUSTOMER",
        entity_type="reservation",
        entity_id=str(r.id),
        before_state={"status": prev},
        after_state={"status": "cancelled", "reference_code": r.reference_code},
        ip_address=ip_address,
    )
    db.commit()
    return serialize_reservation(_load_reservation(db, r.id))


def cancel_customer_appointment(
    db: Session,
    apt_id: uuid.UUID,
    user: User,
    ip_address: str | None = None,
) -> AppointmentOut:
    customer = _get_or_create_customer(db, user)
    a = _load_appointment(db, apt_id)
    if a.customer_id != customer.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your appointment")
    if a.status not in {"pending", "confirmed"}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot cancel this appointment")

    prev = a.status
    a.status = "cancelled"

    record_audit_log(
        db,
        actor_id=user.id,
        action="APPOINTMENT_CANCELLED_BY_CUSTOMER",
        entity_type="appointment",
        entity_id=str(a.id),
        before_state={"status": prev},
        after_state={"status": "cancelled", "reference_code": a.reference_code},
        ip_address=ip_address,
    )
    db.commit()
    return serialize_appointment(_load_appointment(db, a.id))


def manage_list_reservations(db: Session, status_filter: str | None = None) -> list[ReservationOut]:
    query = db.query(Reservation).options(
        joinedload(Reservation.customer).joinedload(Customer.user),
        joinedload(Reservation.vehicle).joinedload(Vehicle.images),
        joinedload(Reservation.assignee),
    )
    if status_filter:
        query = query.filter(Reservation.status == status_filter)
    rows = query.order_by(Reservation.created_at.desc()).all()
    return [serialize_reservation(r) for r in rows]


def manage_update_reservation(
    db: Session,
    res_id: uuid.UUID,
    payload: ReservationManageUpdateRequest,
    actor: User,
    ip_address: str | None = None,
) -> ReservationOut:
    r = _load_reservation(db, res_id)
    before = {"status": r.status, "assigned_to": str(r.assigned_to) if r.assigned_to else None}

    if payload.sales_notes is not None:
        r.sales_notes = payload.sales_notes
    if payload.assigned_to is not None:
        r.assigned_to = payload.assigned_to

    if payload.status and payload.status != r.status:
        r.status = payload.status
        if r.vehicle:
            if payload.status in {"pending", "confirmed"}:
                r.vehicle.status = "reserved"
            elif payload.status in {"rejected", "cancelled"} and r.vehicle.status == "reserved":
                r.vehicle.status = "available"
            elif payload.status == "completed" and r.vehicle.status != "sold":
                r.vehicle.status = "sold"
                db.add(
                    InventoryMovement(
                        item_type="vehicle",
                        vehicle_id=r.vehicle.id,
                        movement_type="sale",
                        quantity_delta=-1,
                        previous_stock=1,
                        new_stock=0,
                        notes=f"Vehicle sold via reservation {r.reference_code}",
                        performed_by=actor.id,
                    )
                )

    record_audit_log(
        db,
        actor_id=actor.id,
        action="RESERVATION_UPDATED",
        entity_type="reservation",
        entity_id=str(r.id),
        before_state=before,
        after_state={"reference_code": r.reference_code, "status": r.status},
        ip_address=ip_address,
    )
    db.commit()
    return serialize_reservation(_load_reservation(db, r.id))


def manage_list_appointments(db: Session, status_filter: str | None = None) -> list[AppointmentOut]:
    query = db.query(Appointment).options(
        joinedload(Appointment.customer).joinedload(Customer.user),
        joinedload(Appointment.vehicle),
        joinedload(Appointment.assignee),
    )
    if status_filter:
        query = query.filter(Appointment.status == status_filter)
    rows = query.order_by(Appointment.scheduled_at.asc()).all()
    return [serialize_appointment(a) for a in rows]


def manage_update_appointment(
    db: Session,
    apt_id: uuid.UUID,
    payload: AppointmentManageUpdateRequest,
    actor: User,
    ip_address: str | None = None,
) -> AppointmentOut:
    a = _load_appointment(db, apt_id)
    before = {"status": a.status, "scheduled_at": a.scheduled_at.isoformat()}

    if payload.status is not None:
        a.status = payload.status
    if payload.scheduled_at is not None:
        a.scheduled_at = payload.scheduled_at
    if payload.sales_notes is not None:
        a.sales_notes = payload.sales_notes
    if payload.assigned_to is not None:
        a.assigned_to = payload.assigned_to

    record_audit_log(
        db,
        actor_id=actor.id,
        action="APPOINTMENT_UPDATED",
        entity_type="appointment",
        entity_id=str(a.id),
        before_state=before,
        after_state={"reference_code": a.reference_code, "status": a.status},
        ip_address=ip_address,
    )
    db.commit()
    return serialize_appointment(_load_appointment(db, a.id))


def list_sales_staff(db: Session) -> list[SalesStaffOut]:
    users = (
        db.query(User)
        .join(User.roles)
        .filter(
            User.is_active.is_(True),
            Role.name.in_(["Superadmin", "Sales Manager", "Sales Employee"]),
        )
        .distinct()
        .order_by(User.full_name.asc())
        .all()
    )
    return [SalesStaffOut(id=u.id, full_name=u.full_name, email=u.email) for u in users]
