import uuid

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_permission
from app.domains.hr.schemas import (
    AttendanceLogOut,
    ClockActionRequest,
    EmployeeProfileOut,
    EmployeeUpdateRequest,
    LeaveRequestCreate,
    LeaveRequestOut,
    LeaveReviewRequest,
)
from app.domains.hr.service import (
    cancel_my_leave,
    clock_in_employee,
    clock_out_employee,
    get_or_create_employee,
    list_my_attendance,
    list_my_leaves,
    manage_list_all_attendance,
    manage_list_all_leaves,
    manage_list_employees,
    manage_review_leave,
    manage_update_employee,
    serialize_employee,
    submit_leave_request,
)
from app.domains.users.models import Department, User

router = APIRouter(prefix="/hr", tags=["HRIS & Employee Portal"])


# --- SHARED EMPLOYEE SELF-SERVICE ENDPOINTS ---

@router.get("/me/profile", response_model=EmployeeProfileOut)
def get_my_hr_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    emp = get_or_create_employee(db, current_user)
    return serialize_employee(emp)


@router.post("/me/clock-in", response_model=AttendanceLogOut, status_code=status.HTTP_201_CREATED)
def post_clock_in(
    payload: ClockActionRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ip = request.client.host if request.client else None
    return clock_in_employee(db, current_user, payload, ip_address=ip)


@router.post("/me/clock-out", response_model=AttendanceLogOut)
def post_clock_out(
    payload: ClockActionRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ip = request.client.host if request.client else None
    return clock_out_employee(db, current_user, payload, ip_address=ip)


@router.get("/me/attendance", response_model=list[AttendanceLogOut])
def get_my_attendance(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list_my_attendance(db, current_user)


@router.get("/me/leaves", response_model=list[LeaveRequestOut])
def get_my_leaves(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list_my_leaves(db, current_user)


@router.post("/me/leaves", response_model=LeaveRequestOut, status_code=status.HTTP_201_CREATED)
def post_my_leave(
    payload: LeaveRequestCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ip = request.client.host if request.client else None
    return submit_leave_request(db, current_user, payload, ip_address=ip)


@router.post("/me/leaves/{leave_id}/cancel", response_model=LeaveRequestOut)
def post_cancel_my_leave(
    leave_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return cancel_my_leave(db, current_user, leave_id)


# --- HR ADMINISTRATION ENDPOINTS ---

@router.get("/manage/employees", response_model=list[EmployeeProfileOut])
def get_all_employees(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("hr:manage")),
):
    return manage_list_employees(db)


@router.get("/manage/departments", response_model=list[str])
def get_department_names(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("hr:manage")),
):
    return [name for (name,) in db.query(Department.name).order_by(Department.name.asc()).all()]


@router.patch("/manage/employees/{employee_id}", response_model=EmployeeProfileOut)
def patch_employee_profile(
    employee_id: uuid.UUID,
    payload: EmployeeUpdateRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("hr:manage")),
):
    ip = request.client.host if request.client else None
    return manage_update_employee(db, employee_id, payload, actor=actor, ip_address=ip)


@router.get("/manage/attendance", response_model=list[AttendanceLogOut])
def get_all_attendance(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("hr:manage")),
):
    return manage_list_all_attendance(db)


@router.get("/manage/leaves", response_model=list[LeaveRequestOut])
def get_all_leaves(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("hr:manage")),
):
    return manage_list_all_leaves(db)


@router.patch("/manage/leaves/{leave_id}", response_model=LeaveRequestOut)
def review_leave_request(
    leave_id: uuid.UUID,
    payload: LeaveReviewRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("hr:manage")),
):
    ip = request.client.host if request.client else None
    return manage_review_leave(db, leave_id, payload, actor=actor, ip_address=ip)
