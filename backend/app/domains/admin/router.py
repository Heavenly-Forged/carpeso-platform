import uuid

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_permission
from app.domains.admin.schemas import (
    AdminResetPasswordRequest,
    AdminUserOut,
    AuditLogOut,
    CreateEmployeeRequest,
    DepartmentOut,
    PermissionOut,
    RoleWithPermissionsOut,
    UpdateRolePermissionsRequest,
    UpdateUserRolesRequest,
    UpdateUserStatusRequest,
)
from app.domains.admin.service import (
    admin_reset_password,
    create_employee_account,
    list_audit_logs,
    list_roles_with_permissions,
    list_users,
    update_role_permissions,
    update_user_roles,
    update_user_status,
)
from app.domains.users.models import Department, Permission, User

router = APIRouter(prefix="/admin", tags=["Superadmin & RBAC"])


@router.get("/departments", response_model=list[DepartmentOut])
def get_departments(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("users:manage")),
):
    depts = db.query(Department).order_by(Department.name.asc()).all()
    return [DepartmentOut(id=d.id, name=d.name, description=d.description) for d in depts]


@router.get("/users", response_model=list[AdminUserOut])
def get_users(
    search: str | None = Query(default=None),
    user_type: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("users:manage")),
):
    return list_users(db, search=search, user_type=user_type)


@router.post("/employees", response_model=AdminUserOut, status_code=status.HTTP_201_CREATED)
def create_employee(
    payload: CreateEmployeeRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("users:manage")),
):
    ip = request.client.host if request.client else None
    return create_employee_account(db, payload, actor=actor, ip_address=ip)


@router.patch("/users/{user_id}/status", response_model=AdminUserOut)
def patch_user_status(
    user_id: uuid.UUID,
    payload: UpdateUserStatusRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("users:manage")),
):
    ip = request.client.host if request.client else None
    return update_user_status(db, user_id, payload.is_active, actor=actor, ip_address=ip)


@router.patch("/users/{user_id}/roles", response_model=AdminUserOut)
def patch_user_roles(
    user_id: uuid.UUID,
    payload: UpdateUserRolesRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("users:manage")),
):
    ip = request.client.host if request.client else None
    return update_user_roles(db, user_id, payload.role_names, actor=actor, ip_address=ip)


@router.post("/users/{user_id}/reset-password")
def reset_user_password(
    user_id: uuid.UUID,
    payload: AdminResetPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("users:manage")),
):
    ip = request.client.host if request.client else None
    return admin_reset_password(db, user_id, payload.new_password, actor=actor, ip_address=ip)


@router.get("/roles", response_model=list[RoleWithPermissionsOut])
def get_roles(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("roles:manage")),
):
    return list_roles_with_permissions(db)


@router.get("/permissions", response_model=list[PermissionOut])
def get_permissions(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("roles:manage")),
):
    perms = db.query(Permission).order_by(Permission.module.asc(), Permission.code.asc()).all()
    return [PermissionOut(id=p.id, code=p.code, module=p.module, description=p.description) for p in perms]


@router.put("/roles/{role_id}/permissions", response_model=RoleWithPermissionsOut)
def put_role_permissions(
    role_id: uuid.UUID,
    payload: UpdateRolePermissionsRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("roles:manage")),
):
    ip = request.client.host if request.client else None
    return update_role_permissions(db, role_id, payload.permission_codes, actor=actor, ip_address=ip)


@router.get("/audit-logs", response_model=list[AuditLogOut])
def get_audit_logs(
    action: str | None = Query(default=None),
    entity_type: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=250),
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("audit:view")),
):
    return list_audit_logs(db, action=action, entity_type=entity_type, limit=limit)
