import uuid

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_any_permission, require_permission
from app.domains.sales.schemas import (
    AppointmentCreateRequest,
    AppointmentManageUpdateRequest,
    AppointmentOut,
    ReservationCreateRequest,
    ReservationManageUpdateRequest,
    ReservationOut,
    SalesStaffOut,
)
from app.domains.sales.service import (
    cancel_customer_appointment,
    cancel_customer_reservation,
    create_customer_appointment,
    create_customer_reservation,
    list_customer_bookings,
    list_sales_staff,
    manage_list_appointments,
    manage_list_reservations,
    manage_update_appointment,
    manage_update_reservation,
)
from app.domains.users.models import User

router = APIRouter(prefix="/sales", tags=["Reservations, Appointments & Sales"])


# --- CUSTOMER SELF-SERVICE BOOKING ENDPOINTS ---

@router.get("/my")
def get_my_bookings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list_customer_bookings(db, current_user)


@router.post("/my/reservations", response_model=ReservationOut, status_code=status.HTTP_201_CREATED)
def submit_reservation(
    payload: ReservationCreateRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ip = request.client.host if request.client else None
    return create_customer_reservation(db, payload, current_user, ip_address=ip)


@router.post("/my/reservations/{res_id}/cancel", response_model=ReservationOut)
def cancel_my_reservation(
    res_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ip = request.client.host if request.client else None
    return cancel_customer_reservation(db, res_id, current_user, ip_address=ip)


@router.post("/my/appointments", response_model=AppointmentOut, status_code=status.HTTP_201_CREATED)
def submit_appointment(
    payload: AppointmentCreateRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ip = request.client.host if request.client else None
    return create_customer_appointment(db, payload, current_user, ip_address=ip)


@router.post("/my/appointments/{apt_id}/cancel", response_model=AppointmentOut)
def cancel_my_appointment(
    apt_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ip = request.client.host if request.client else None
    return cancel_customer_appointment(db, apt_id, current_user, ip_address=ip)


# --- SALES MANAGEMENT ENDPOINTS ---

@router.get("/manage/staff", response_model=list[SalesStaffOut])
def get_sales_staff(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("sales:manage")),
):
    return list_sales_staff(db)


@router.get("/manage/reservations", response_model=list[ReservationOut])
def get_all_reservations(
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _: User = Depends(
        require_any_permission("reservations:manage", "progress:update_prep", "progress:update_sales")
    ),
):
    return manage_list_reservations(db, status_filter=status_filter)


@router.patch("/manage/reservations/{res_id}", response_model=ReservationOut)
def patch_reservation(
    res_id: uuid.UUID,
    payload: ReservationManageUpdateRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("reservations:manage")),
):
    ip = request.client.host if request.client else None
    return manage_update_reservation(db, res_id, payload, actor=actor, ip_address=ip)


@router.get("/manage/appointments", response_model=list[AppointmentOut])
def get_all_appointments(
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("appointments:manage")),
):
    return manage_list_appointments(db, status_filter=status_filter)


@router.patch("/manage/appointments/{apt_id}", response_model=AppointmentOut)
def patch_appointment(
    apt_id: uuid.UUID,
    payload: AppointmentManageUpdateRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("appointments:manage")),
):
    ip = request.client.host if request.client else None
    return manage_update_appointment(db, apt_id, payload, actor=actor, ip_address=ip)
