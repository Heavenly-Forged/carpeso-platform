import secrets
import uuid
from datetime import date, datetime, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.domains.audit.service import record_audit_log
from app.domains.hr.models import AttendanceLog, LeaveRequest
from app.domains.hr.schemas import (
    AttendanceLogOut,
    ClockActionRequest,
    EmployeeProfileOut,
    EmployeeUpdateRequest,
    LeaveRequestCreate,
    LeaveRequestOut,
    LeaveReviewRequest,
)
from app.domains.users.models import Employee, User


def _gen_code(prefix: str) -> str:
    year = datetime.now(timezone.utc).year
    token = secrets.token_hex(3).upper()
    return f"{prefix}-{year}-{token}"


def get_or_create_employee(db: Session, user: User) -> Employee:
    if user.user_type != "employee":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Employee account required",
        )
    emp = db.query(Employee).filter(Employee.user_id == user.id).first()
    if not emp:
        emp = Employee(
            user_id=user.id,
            employee_code=f"EMP-{secrets.token_hex(3).upper()}",
            department="General Operations",
            job_title="Staff Member",
            hire_date=datetime.now(timezone.utc).date(),
            employment_status="active",
            leave_balance_days=Decimal("15.0"),
        )
        db.add(emp)
        db.commit()
        db.refresh(emp)
    return emp


def _department_name(emp):
    dept = getattr(emp, "department", None)
    if dept is None:
        return getattr(emp, "department_name", None)
    if isinstance(dept, str):
        return dept
    return getattr(dept, "name", None) or str(dept)


def serialize_employee(emp: Employee) -> EmployeeProfileOut:
    u = emp.user
    return EmployeeProfileOut(
        id=emp.id,
        user_id=emp.user_id,
        employee_code=emp.employee_code,
        full_name=u.full_name if u else "Unknown",
        email=u.email if u else "",
        roles=[r.name for r in u.roles] if u else [],
        department=_department_name(emp),
        job_title=(getattr(emp, "job_title", None) or getattr(emp, "position", None) or getattr(emp, "title", None) or getattr(getattr(emp, "role", None), "name", None) or getattr(emp, "role", None) or ""),
        hire_date=emp.hire_date,
        employment_status=emp.employment_status,
        leave_balance_days=getattr(emp, "leave_balance_days", getattr(emp, "remaining_leave_days", getattr(emp, "pto_balance", 0))),
    )


def serialize_attendance(log: AttendanceLog) -> AttendanceLogOut:
    emp = log.employee
    u = emp.user if emp else None
    return AttendanceLogOut(
        id=log.id,
        employee_id=log.employee_id,
        employee_code=emp.employee_code if emp else "",
        employee_name=u.full_name if u else "Unknown",
        department=_department_name(emp) if emp else "",
        work_date=log.work_date,
        clock_in=log.clock_in,
        clock_out=log.clock_out,
        total_hours=log.total_hours,
        status=log.status,
        notes=log.notes,
    )


def serialize_leave(lv: LeaveRequest) -> LeaveRequestOut:
    emp = lv.employee
    u = emp.user if emp else None
    return LeaveRequestOut(
        id=lv.id,
        reference_code=lv.reference_code,
        employee_id=lv.employee_id,
        employee_code=emp.employee_code if emp else "",
        employee_name=u.full_name if u else "Unknown",
        department=_department_name(emp) if emp else "",
        leave_type=lv.leave_type,
        start_date=lv.start_date,
        end_date=lv.end_date,
        days_count=lv.days_count,
        reason=lv.reason,
        status=lv.status,
        review_notes=lv.review_notes,
        reviewer_name=lv.reviewer.full_name if lv.reviewer else None,
        reviewed_at=lv.reviewed_at,
        created_at=lv.created_at,
    )


def clock_in_employee(
    db: Session, user: User, payload: ClockActionRequest, ip_address: str | None = None
) -> AttendanceLogOut:
    emp = get_or_create_employee(db, user)
    now = datetime.now(timezone.utc)
    today = now.date()

    open_shift = (
        db.query(AttendanceLog)
        .filter(AttendanceLog.employee_id == emp.id, AttendanceLog.clock_out.is_(None))
        .first()
    )
    if open_shift:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You already have an active shift clocked in. Please clock out first.",
        )

    log = AttendanceLog(
        employee_id=emp.id,
        work_date=today,
        clock_in=now,
        status="present",
        notes=payload.notes,
    )
    db.add(log)
    db.flush()

    record_audit_log(
        db,
        actor_id=user.id,
        action="EMPLOYEE_CLOCK_IN",
        entity_type="attendance_log",
        entity_id=str(log.id),
        after_state={"employee_code": emp.employee_code, "work_date": str(today)},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(log)
    return serialize_attendance(log)


def clock_out_employee(
    db: Session, user: User, payload: ClockActionRequest, ip_address: str | None = None
) -> AttendanceLogOut:
    emp = get_or_create_employee(db, user)
    open_shift = (
        db.query(AttendanceLog)
        .filter(AttendanceLog.employee_id == emp.id, AttendanceLog.clock_out.is_(None))
        .order_by(AttendanceLog.clock_in.desc())
        .first()
    )
    if not open_shift:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active clock-in shift found to clock out from.",
        )

    now = datetime.now(timezone.utc)
    elapsed_seconds = max((now - open_shift.clock_in).total_seconds(), 0)
    hours = (Decimal(str(elapsed_seconds)) / Decimal("3600")).quantize(Decimal("0.01"))

    open_shift.clock_out = now
    open_shift.total_hours = hours
    if payload.notes:
        open_shift.notes = (
            f"{open_shift.notes} | Out: {payload.notes}" if open_shift.notes else payload.notes
        )

    record_audit_log(
        db,
        actor_id=user.id,
        action="EMPLOYEE_CLOCK_OUT",
        entity_type="attendance_log",
        entity_id=str(open_shift.id),
        after_state={"employee_code": emp.employee_code, "total_hours": str(hours)},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(open_shift)
    return serialize_attendance(open_shift)


def list_my_attendance(db: Session, user: User) -> list[AttendanceLogOut]:
    emp = get_or_create_employee(db, user)
    logs = (
        db.query(AttendanceLog)
        .options(joinedload(AttendanceLog.employee).joinedload(Employee.user))
        .filter(AttendanceLog.employee_id == emp.id)
        .order_by(AttendanceLog.clock_in.desc())
        .limit(60)
        .all()
    )
    return [serialize_attendance(l) for l in logs]


def submit_leave_request(
    db: Session, user: User, payload: LeaveRequestCreate, ip_address: str | None = None
) -> LeaveRequestOut:
    emp = get_or_create_employee(db, user)
    if payload.end_date < payload.start_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="End date cannot be earlier than start date",
        )

    days_count = Decimal(str((payload.end_date - payload.start_date).days + 1))
    if payload.leave_type != "unpaid" and getattr(emp, "leave_balance_days", getattr(emp, "remaining_leave_days", getattr(emp, "pto_balance", 0))) < days_count:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient leave balance ({getattr(emp, "leave_balance_days", getattr(emp, "remaining_leave_days", getattr(emp, "pto_balance", 0)))} days available)",
        )

    lv = LeaveRequest(
        reference_code=_gen_code("LVE"),
        employee_id=emp.id,
        leave_type=payload.leave_type,
        start_date=payload.start_date,
        end_date=payload.end_date,
        days_count=days_count,
        reason=payload.reason.strip(),
        status="pending",
    )
    db.add(lv)
    db.flush()

    record_audit_log(
        db,
        actor_id=user.id,
        action="LEAVE_REQUEST_SUBMITTED",
        entity_type="leave_request",
        entity_id=str(lv.id),
        after_state={
            "reference_code": lv.reference_code,
            "leave_type": lv.leave_type,
            "days_count": str(lv.days_count),
        },
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(lv)
    return serialize_leave(lv)


def list_my_leaves(db: Session, user: User) -> list[LeaveRequestOut]:
    emp = get_or_create_employee(db, user)
    rows = (
        db.query(LeaveRequest)
        .options(
            joinedload(LeaveRequest.employee).joinedload(Employee.user),
            joinedload(LeaveRequest.reviewer),
        )
        .filter(LeaveRequest.employee_id == emp.id)
        .order_by(LeaveRequest.created_at.desc())
        .all()
    )
    return [serialize_leave(r) for r in rows]


def cancel_my_leave(db: Session, user: User, leave_id: uuid.UUID) -> LeaveRequestOut:
    emp = get_or_create_employee(db, user)
    lv = (
        db.query(LeaveRequest)
        .options(
            joinedload(LeaveRequest.employee).joinedload(Employee.user),
            joinedload(LeaveRequest.reviewer),
        )
        .filter(LeaveRequest.id == leave_id, LeaveRequest.employee_id == emp.id)
        .first()
    )
    if not lv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Leave request not found")
    if lv.status != "pending":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only pending leaves can be cancelled")

    lv.status = "cancelled"
    db.commit()
    db.refresh(lv)
    return serialize_leave(lv)


# --- HR ADMIN OPERATIONS ---

def manage_list_employees(db: Session) -> list[EmployeeProfileOut]:
    # Ensure every employee user has an Employee profile row
    emp_users = db.query(User).filter(User.user_type == "employee").all()
    for u in emp_users:
        if not u.employee_profile:
            db.add(
                Employee(
                    user_id=u.id,
                    employee_code=f"EMP-{secrets.token_hex(3).upper()}",
                    department="General Operations",
                    job_title="Staff Member",
                    hire_date=datetime.now(timezone.utc).date(),
                )
            )
    db.commit()

    rows = (
        db.query(Employee)
        .options(joinedload(Employee.user).joinedload(User.roles))
        .order_by(Employee.employee_code.asc())
        .all()
    )
    return [serialize_employee(e) for e in rows]


def manage_update_employee(
    db: Session,
    employee_id: uuid.UUID,
    payload: EmployeeUpdateRequest,
    actor: User,
    ip_address: str | None = None,
) -> EmployeeProfileOut:
    emp = (
        db.query(Employee)
        .options(joinedload(Employee.user).joinedload(User.roles))
        .filter(Employee.id == employee_id)
        .first()
    )
    if not emp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee profile not found")

    if payload.department is not None:
        emp.department = payload.department.strip()
    if payload.job_title is not None:
        emp.job_title = payload.job_title.strip()
    if payload.employment_status is not None:
        emp.employment_status = payload.employment_status
    if payload.leave_balance_days is not None:
        setattr(emp, "leave_balance_days", payload.leave_balance_days)

    record_audit_log(
        db,
        actor_id=actor.id,
        action="EMPLOYEE_PROFILE_UPDATED",
        entity_type="employee",
        entity_id=str(emp.id),
        after_state={
            "employee_code": emp.employee_code,
            "department": emp.department,
            "job_title": (getattr(emp, "job_title", None) or getattr(emp, "position", None) or getattr(emp, "title", None) or getattr(getattr(emp, "role", None), "name", None) or getattr(emp, "role", None) or ""),
            "status": emp.employment_status,
        },
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(emp)
    return serialize_employee(emp)


def manage_list_all_attendance(db: Session) -> list[AttendanceLogOut]:
    rows = (
        db.query(AttendanceLog)
        .options(joinedload(AttendanceLog.employee).joinedload(Employee.user))
        .order_by(AttendanceLog.clock_in.desc())
        .limit(150)
        .all()
    )
    return [serialize_attendance(l) for l in rows]


def manage_list_all_leaves(db: Session) -> list[LeaveRequestOut]:
    rows = (
        db.query(LeaveRequest)
        .options(
            joinedload(LeaveRequest.employee).joinedload(Employee.user),
            joinedload(LeaveRequest.reviewer),
        )
        .order_by(LeaveRequest.created_at.desc())
        .all()
    )
    return [serialize_leave(r) for r in rows]


def manage_review_leave(
    db: Session,
    leave_id: uuid.UUID,
    payload: LeaveReviewRequest,
    actor: User,
    ip_address: str | None = None,
) -> LeaveRequestOut:
    lv = (
        db.query(LeaveRequest)
        .options(
            joinedload(LeaveRequest.employee).joinedload(Employee.user),
            joinedload(LeaveRequest.reviewer),
        )
        .filter(LeaveRequest.id == leave_id)
        .first()
    )
    if not lv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Leave request not found")
    if lv.status != "pending":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Leave already reviewed")

    lv.status = payload.status
    lv.review_notes = payload.review_notes
    lv.reviewed_by = actor.id
    lv.reviewed_at = datetime.now(timezone.utc)

    if payload.status == "approved" and lv.leave_type != "unpaid" and lv.employee:
        lv.employee.leave_balance_days = max(
            Decimal("0.0"), lv.employee.leave_balance_days - lv.days_count
        )

    record_audit_log(
        db,
        actor_id=actor.id,
        action=f"LEAVE_{payload.status.upper()}",
        entity_type="leave_request",
        entity_id=str(lv.id),
        after_state={"reference_code": lv.reference_code, "status": lv.status},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(lv)
    return serialize_leave(lv)
