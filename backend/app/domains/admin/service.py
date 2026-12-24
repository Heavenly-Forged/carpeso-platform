import uuid

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.security import hash_password
from app.domains.admin.schemas import (
    AdminUserOut,
    AuditLogOut,
    CreateEmployeeRequest,
    EmployeeSummaryOut,
    RoleWithPermissionsOut,
)
from app.domains.audit.models import AuditLog
from app.domains.audit.service import record_audit_log
from app.domains.users.models import Department, Employee, Permission, Role, User


def serialize_admin_user(user: User) -> AdminUserOut:
    emp_out = None
    if user.employee_profile:
        ep = user.employee_profile
        emp_out = EmployeeSummaryOut(
            id=ep.id,
            employee_code=ep.employee_code,
            department_id=ep.department_id,
            department_name=ep.department.name if ep.department else None,
            position=ep.position,
            employment_status=ep.employment_status,
            hire_date=ep.hire_date,
        )
    return AdminUserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        user_type=user.user_type,
        is_active=user.is_active,
        roles=sorted([r.name for r in user.roles]),
        employee_profile=emp_out,
        created_at=user.created_at,
    )


def list_users(db: Session, search: str | None = None, user_type: str | None = None) -> list[AdminUserOut]:
    query = db.query(User).options(
        joinedload(User.roles),
        joinedload(User.employee_profile).joinedload(Employee.department),
    )
    if user_type in {"customer", "employee"}:
        query = query.filter(User.user_type == user_type)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter((User.full_name.ilike(term)) | (User.email.ilike(term)))

    users = query.order_by(User.created_at.desc()).all()
    return [serialize_admin_user(u) for u in users]


def create_employee_account(
    db: Session,
    payload: CreateEmployeeRequest,
    actor: User,
    ip_address: str | None = None,
) -> AdminUserOut:
    normalized_email = payload.email.strip().lower()
    if db.query(User).filter(User.email == normalized_email).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered")

    normalized_code = payload.employee_code.strip().upper()
    if db.query(Employee).filter(Employee.employee_code == normalized_code).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Employee code already exists")

    if "Customer" in payload.role_names:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot assign Customer role to employee")

    roles = db.query(Role).filter(Role.name.in_(payload.role_names)).all()
    if len(roles) != len(set(payload.role_names)):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="One or more roles are invalid")

    if payload.department_id:
        dept = db.query(Department).filter(Department.id == payload.department_id).first()
        if not dept:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Department not found")

    user = User(
        email=normalized_email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        phone=payload.phone.strip() if payload.phone else None,
        user_type="employee",
        is_active=True,
    )
    user.roles = roles
    db.add(user)
    db.flush()

    employee = Employee(
        user_id=user.id,
        department_id=payload.department_id,
        employee_code=normalized_code,
        position=payload.position.strip(),
        employment_status="active",
        hire_date=payload.hire_date,
    )
    db.add(employee)

    record_audit_log(
        db,
        actor_id=actor.id,
        action="EMPLOYEE_CREATED",
        entity_type="user",
        entity_id=str(user.id),
        after_state={
            "email": user.email,
            "full_name": user.full_name,
            "employee_code": normalized_code,
            "roles": sorted([r.name for r in roles]),
        },
        ip_address=ip_address,
    )
    db.commit()

    created = (
        db.query(User)
        .options(joinedload(User.roles), joinedload(User.employee_profile).joinedload(Employee.department))
        .filter(User.id == user.id)
        .first()
    )
    return serialize_admin_user(created)


def update_user_status(
    db: Session,
    user_id: uuid.UUID,
    is_active: bool,
    actor: User,
    ip_address: str | None = None,
) -> AdminUserOut:
    if user_id == actor.id and not is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot deactivate your own account")

    user = (
        db.query(User)
        .options(joinedload(User.roles), joinedload(User.employee_profile).joinedload(Employee.department))
        .filter(User.id == user_id)
        .first()
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    before = {"is_active": user.is_active}
    user.is_active = is_active

    record_audit_log(
        db,
        actor_id=actor.id,
        action="USER_STATUS_CHANGED",
        entity_type="user",
        entity_id=str(user.id),
        before_state=before,
        after_state={"is_active": is_active, "email": user.email},
        ip_address=ip_address,
    )
    db.commit()
    return serialize_admin_user(user)


def update_user_roles(
    db: Session,
    user_id: uuid.UUID,
    role_names: list[str],
    actor: User,
    ip_address: str | None = None,
) -> AdminUserOut:
    user = (
        db.query(User)
        .options(joinedload(User.roles), joinedload(User.employee_profile).joinedload(Employee.department))
        .filter(User.id == user_id)
        .first()
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if user.user_type != "employee":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Roles can only be reassigned for employees")

    if "Customer" in role_names:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot assign Customer role to employee")

    roles = db.query(Role).filter(Role.name.in_(role_names)).all()
    if len(roles) != len(set(role_names)):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="One or more roles are invalid")

    before_roles = sorted([r.name for r in user.roles])
    user.roles = roles
    after_roles = sorted([r.name for r in roles])

    record_audit_log(
        db,
        actor_id=actor.id,
        action="USER_ROLES_UPDATED",
        entity_type="user",
        entity_id=str(user.id),
        before_state={"roles": before_roles},
        after_state={"roles": after_roles, "email": user.email},
        ip_address=ip_address,
    )
    db.commit()
    return serialize_admin_user(user)


def admin_reset_password(
    db: Session,
    user_id: uuid.UUID,
    new_password: str,
    actor: User,
    ip_address: str | None = None,
) -> dict:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.password_hash = hash_password(new_password)
    record_audit_log(
        db,
        actor_id=actor.id,
        action="ADMIN_PASSWORD_RESET",
        entity_type="user",
        entity_id=str(user.id),
        after_state={"email": user.email, "password_reset": True},
        ip_address=ip_address,
    )
    db.commit()
    return {"message": f"Password updated for {user.email}"}


def list_roles_with_permissions(db: Session) -> list[RoleWithPermissionsOut]:
    roles = db.query(Role).options(joinedload(Role.permissions)).order_by(Role.name.asc()).all()
    return [
        RoleWithPermissionsOut(
            id=r.id,
            name=r.name,
            description=r.description,
            is_system_role=r.is_system_role,
            permissions=sorted([p.code for p in r.permissions]),
        )
        for r in roles
    ]


def update_role_permissions(
    db: Session,
    role_id: uuid.UUID,
    permission_codes: list[str],
    actor: User,
    ip_address: str | None = None,
) -> RoleWithPermissionsOut:
    role = db.query(Role).options(joinedload(Role.permissions)).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found")

    if role.name == "Customer":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Customer role cannot hold management permissions")

    if role.name == "Superadmin":
        required_core = {"users:manage", "roles:manage", "audit:view"}
        if not required_core.issubset(set(permission_codes)):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Superadmin must retain users:manage, roles:manage, and audit:view",
            )

    perms = db.query(Permission).filter(Permission.code.in_(permission_codes)).all()
    if len(perms) != len(set(permission_codes)):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid permission code provided")

    before_perms = sorted([p.code for p in role.permissions])
    role.permissions = perms
    after_perms = sorted([p.code for p in perms])

    record_audit_log(
        db,
        actor_id=actor.id,
        action="ROLE_PERMISSIONS_UPDATED",
        entity_type="role",
        entity_id=str(role.id),
        before_state={"role": role.name, "permissions": before_perms},
        after_state={"role": role.name, "permissions": after_perms},
        ip_address=ip_address,
    )
    db.commit()

    return RoleWithPermissionsOut(
        id=role.id,
        name=role.name,
        description=role.description,
        is_system_role=role.is_system_role,
        permissions=after_perms,
    )


def list_audit_logs(
    db: Session,
    action: str | None = None,
    entity_type: str | None = None,
    limit: int = 100,
) -> list[AuditLogOut]:
    query = db.query(AuditLog, User).outerjoin(User, AuditLog.actor_id == User.id)
    if action:
        query = query.filter(AuditLog.action.ilike(f"%{action.strip()}%"))
    if entity_type:
        query = query.filter(AuditLog.entity_type == entity_type.strip())

    rows = query.order_by(AuditLog.created_at.desc()).limit(min(limit, 250)).all()
    results: list[AuditLogOut] = []
    for log, actor in rows:
        results.append(
            AuditLogOut(
                id=log.id,
                actor_id=log.actor_id,
                actor_email=actor.email if actor else None,
                actor_name=actor.full_name if actor else "System / Anonymous",
                action=log.action,
                entity_type=log.entity_type,
                entity_id=log.entity_id,
                before_state=log.before_state,
                after_state=log.after_state,
                ip_address=log.ip_address,
                created_at=log.created_at,
            )
        )
    return results
