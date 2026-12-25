import uuid

from fastapi import APIRouter, Depends, Query, Request, status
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
    get_vehicle_by_id,
    list_inventory_movements,
    list_parts,
    list_vehicles,
    update_part,
    update_vehicle,
)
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

import uuid
from pathlib import Path
from fastapi import File, Request, UploadFile

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB


@inventory_router.post("/upload-image")
async def upload_product_image(
    request: Request,
    file: UploadFile = File(...),
    current_user=Depends(require_permission("catalog:write")),
):
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format. Please upload a JPG, JPEG, PNG, or WebP file.",
        )

    raw = await file.read()
    if len(raw) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=400,
            detail="Image exceeds the 5 MB maximum upload size.",
        )

    ext = ALLOWED_IMAGE_TYPES[file.content_type]
    filename = f"{uuid.uuid4().hex}{ext}"
    dest_dir = Path(__file__).resolve().parents[3] / "uploads" / "products"
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest_path = dest_dir / filename
    dest_path.write_bytes(raw)

    base_url = str(request.base_url).rstrip("/")
    return {"image_url": f"{base_url}/uploads/products/{filename}", "filename": filename}
