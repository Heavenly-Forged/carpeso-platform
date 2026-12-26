import uuid

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_any_permission, require_employee, require_permission
from app.domains.orders.schemas import (
    PartCheckoutRequest,
    PartOrderOut,
    PartOrderUpdateRequest,
    ProgressStageOut,
    ProgressStageUpdateRequest,
)
from app.domains.orders.service import (
    cancel_customer_order,
    checkout_parts_order,
    get_or_init_reservation_progress,
    list_customer_orders,
    manage_list_part_orders,
    manage_update_part_order,
    manage_update_progress_stage,
)
from app.domains.users.models import User

router = APIRouter(prefix="/orders", tags=["Parts Orders & Purchase Progress"])


# --- CUSTOMER SELF-SERVICE ENDPOINTS ---

@router.post("/my/checkout", response_model=PartOrderOut, status_code=status.HTTP_201_CREATED)
def submit_parts_checkout(
    payload: PartCheckoutRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ip = request.client.host if request.client else None
    return checkout_parts_order(db, payload, current_user, ip_address=ip)


@router.get("/my", response_model=list[PartOrderOut])
def get_my_part_orders(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list_customer_orders(db, current_user)


@router.post("/my/part-orders/{order_id}/cancel", response_model=PartOrderOut)
def cancel_my_part_order(
    order_id: uuid.UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ip = request.client.host if request.client else None
    return cancel_customer_order(db, order_id, current_user, ip_address=ip)


@router.get("/reservations/{reservation_id}/progress", response_model=list[ProgressStageOut])
def get_reservation_progress(
    reservation_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_or_init_reservation_progress(db, reservation_id, current_user)


# --- MANAGEMENT OPERATIONS ENDPOINTS ---

@router.get("/manage/part-orders", response_model=list[PartOrderOut])
def get_all_part_orders(
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _: User = Depends(
        require_any_permission("orders:manage", "progress:update_prep", "progress:update_sales")
    ),
):
    return manage_list_part_orders(db, status_filter=status_filter)


@router.patch("/manage/part-orders/{order_id}", response_model=PartOrderOut)
def patch_part_order(
    order_id: uuid.UUID,
    payload: PartOrderUpdateRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("orders:manage")),
):
    ip = request.client.host if request.client else None
    return manage_update_part_order(db, order_id, payload, actor=actor, ip_address=ip)


@router.patch("/manage/progress/{stage_id}", response_model=ProgressStageOut)
def patch_progress_stage(
    stage_id: uuid.UUID,
    payload: ProgressStageUpdateRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_employee),
):
    ip = request.client.host if request.client else None
    return manage_update_progress_stage(db, stage_id, payload, actor=actor, ip_address=ip)
