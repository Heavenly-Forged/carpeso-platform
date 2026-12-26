import uuid

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_permission
from app.domains.catalog.schemas import (
    InventoryMovementOut,
    PartCreateRequest,
    PartOut,
    PartStockAdjustRequest,
    PartUpdateRequest,
    VehicleCreateRequest,
    VehicleOut,
    VehicleUpdateRequest,
)
from app.domains.catalog.service import (
    adjust_part_stock,
    create_part,
    create_vehicle,
    get_part_by_id,
    get_vehicle_by_id,
    list_inventory_movements,
    list_parts,
    list_vehicles,
    update_part,
    update_vehicle,
)
from app.domains.files.models import StoredFile
from app.domains.files.service import IMAGE_TYPES, file_response, store_upload
from app.domains.users.models import User

public_router = APIRouter(prefix="/catalog", tags=["Public Showroom Catalog"])
inventory_router = APIRouter(prefix="/inventory", tags=["Inventory & Catalog Management"])


# --- PUBLIC STOREFRONT ENDPOINTS ---

@public_router.get("/vehicles", response_model=list[VehicleOut])
def browse_vehicles(
    category: str | None = Query(default=None),
    condition: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return list_vehicles(db, public_only=True, category=category, condition=condition, search=search)


@public_router.get("/vehicles/{vehicle_id}", response_model=VehicleOut)
def get_public_vehicle(vehicle_id: uuid.UUID, db: Session = Depends(get_db)):
    return get_vehicle_by_id(db, vehicle_id)


@public_router.get("/parts", response_model=list[PartOut])
def browse_parts(
    category: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return list_parts(db, public_only=True, category=category, search=search)


@public_router.get("/parts/{part_id}", response_model=PartOut)
def get_public_part(part_id: uuid.UUID, db: Session = Depends(get_db)):
    return get_part_by_id(db, part_id)


# --- INTERNAL MANAGEMENT ENDPOINTS ---

@inventory_router.get("/vehicles", response_model=list[VehicleOut])
def manage_list_vehicles(
    category: str | None = Query(default=None),
    condition: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("catalog:read")),
):
    return list_vehicles(
        db,
        public_only=False,
        category=category,
        condition=condition,
        status_filter=status_filter,
        search=search,
    )


@inventory_router.post("/vehicles", response_model=VehicleOut, status_code=status.HTTP_201_CREATED)
def manage_create_vehicle(
    payload: VehicleCreateRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("catalog:write")),
):
    ip = request.client.host if request.client else None
    return create_vehicle(db, payload, actor=actor, ip_address=ip)


@inventory_router.patch("/vehicles/{vehicle_id}", response_model=VehicleOut)
def manage_update_vehicle(
    vehicle_id: uuid.UUID,
    payload: VehicleUpdateRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("catalog:write")),
):
    ip = request.client.host if request.client else None
    return update_vehicle(db, vehicle_id, payload, actor=actor, ip_address=ip)


@inventory_router.get("/parts", response_model=list[PartOut])
def manage_list_parts(
    category: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("catalog:read")),
):
    return list_parts(db, public_only=False, category=category, search=search)


@inventory_router.post("/parts", response_model=PartOut, status_code=status.HTTP_201_CREATED)
def manage_create_part(
    payload: PartCreateRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("catalog:write")),
):
    ip = request.client.host if request.client else None
    return create_part(db, payload, actor=actor, ip_address=ip)


@inventory_router.patch("/parts/{part_id}", response_model=PartOut)
def manage_update_part(
    part_id: uuid.UUID,
    payload: PartUpdateRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("catalog:write")),
):
    ip = request.client.host if request.client else None
    return update_part(db, part_id, payload, actor=actor, ip_address=ip)


@inventory_router.post("/parts/{part_id}/stock", response_model=PartOut)
def manage_adjust_part_stock(
    part_id: uuid.UUID,
    payload: PartStockAdjustRequest,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("inventory:adjust")),
):
    ip = request.client.host if request.client else None
    return adjust_part_stock(db, part_id, payload, actor=actor, ip_address=ip)


@inventory_router.get("/movements", response_model=list[InventoryMovementOut])
def manage_get_movements(
    limit: int = Query(default=80, ge=1, le=200),
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("catalog:read")),
):
    return list_inventory_movements(db, limit=limit)


# --- PRODUCT IMAGES ---

@inventory_router.post("/upload-image")
def upload_product_image(
    request: Request,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("catalog:write")),
):
    stored = store_upload(db, file, purpose="product_image", allowed_types=IMAGE_TYPES, user_id=actor.id)
    db.commit()
    # Behind the hosting proxy the request looks like plain http; use the original scheme
    # so the HTTPS storefront does not receive a blocked http:// image link.
    scheme = request.headers.get("x-forwarded-proto", request.url.scheme).split(",")[0].strip()
    image_url = request.url_for("get_product_image", file_id=stored.id).replace(scheme=scheme)
    return {"image_url": str(image_url), "filename": stored.filename}


@public_router.get("/images/{file_id}")
def get_product_image(file_id: uuid.UUID, db: Session = Depends(get_db)):
    stored = (
        db.query(StoredFile)
        .filter(StoredFile.id == file_id, StoredFile.purpose == "product_image")
        .first()
    )
    if not stored:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image not found")
    return file_response(stored, public=True)
