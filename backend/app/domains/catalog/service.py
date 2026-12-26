import uuid

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.domains.audit.service import record_audit_log
from app.domains.catalog.models import InventoryMovement, Part, Vehicle, VehicleImage
from app.domains.catalog.schemas import (
    InventoryMovementOut,
    PartCreateRequest,
    PartOut,
    PartStockAdjustRequest,
    PartUpdateRequest,
    VehicleCreateRequest,
    VehicleImageOut,
    VehicleOut,
    VehicleUpdateRequest,
)
from app.domains.sales.models import Reservation
from app.domains.users.models import User


def serialize_vehicle(v: Vehicle) -> VehicleOut:
    imgs = sorted(v.images, key=lambda i: (not i.is_primary, i.sort_order))
    return VehicleOut(
        id=v.id,
        sku=v.sku,
        category=v.category,
        condition=v.condition,
        brand=v.brand,
        model=v.model,
        year=v.year,
        price=v.price,
        status=v.status,
        description=v.description,
        specs=v.specs or {},
        is_featured=v.is_featured,
        images=[
            VehicleImageOut(
                id=img.id,
                image_url=img.image_url,
                is_primary=img.is_primary,
                sort_order=img.sort_order,
            )
            for img in imgs
        ],
        created_at=v.created_at,
    )


def serialize_part(p: Part) -> PartOut:
    return PartOut(
        id=p.id,
        sku=p.sku,
        name=p.name,
        category=p.category,
        compatible_with=p.compatible_with,
        price=p.price,
        stock_quantity=p.stock_quantity,
        reorder_level=p.reorder_level,
        is_low_stock=p.stock_quantity <= p.reorder_level,
        image_url=p.image_url,
        description=p.description,
        is_active=p.is_active,
        created_at=p.created_at,
    )


def list_vehicles(
    db: Session,
    *,
    public_only: bool = False,
    category: str | None = None,
    condition: str | None = None,
    status_filter: str | None = None,
    search: str | None = None,
) -> list[VehicleOut]:
    query = db.query(Vehicle).options(joinedload(Vehicle.images))
    if public_only:
        query = query.filter(Vehicle.status.in_(["available", "reserved"]))
    elif status_filter:
        query = query.filter(Vehicle.status == status_filter)

    if category in {"car", "motorcycle"}:
        query = query.filter(Vehicle.category == category)
    if condition in {"brand_new", "second_hand"}:
        query = query.filter(Vehicle.condition == condition)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            (Vehicle.brand.ilike(term)) | (Vehicle.model.ilike(term)) | (Vehicle.sku.ilike(term))
        )

    vehicles = query.order_by(Vehicle.is_featured.desc(), Vehicle.created_at.desc()).all()
    return [serialize_vehicle(v) for v in vehicles]


def get_vehicle_by_id(db: Session, vehicle_id: uuid.UUID) -> VehicleOut:
    vehicle = (
        db.query(Vehicle)
        .options(joinedload(Vehicle.images))
        .filter(Vehicle.id == vehicle_id)
        .first()
    )
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")
    return serialize_vehicle(vehicle)


def create_vehicle(
    db: Session,
    payload: VehicleCreateRequest,
    actor: User,
    ip_address: str | None = None,
) -> VehicleOut:
    normalized_sku = payload.sku.strip().upper()
    if db.query(Vehicle).filter(Vehicle.sku == normalized_sku).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Vehicle SKU already exists")

    vehicle = Vehicle(
        sku=normalized_sku,
        category=payload.category,
        condition=payload.condition,
        brand=payload.brand.strip(),
        model=payload.model.strip(),
        year=payload.year,
        price=payload.price,
        status=payload.status,
        description=payload.description,
        specs=payload.specs,
        is_featured=payload.is_featured,
    )
    db.add(vehicle)
    db.flush()

    for idx, img in enumerate(payload.images):
        db.add(
            VehicleImage(
                vehicle_id=vehicle.id,
                image_url=img.image_url.strip(),
                is_primary=img.is_primary or idx == 0,
                sort_order=img.sort_order if img.sort_order else idx,
            )
        )

    db.add(
        InventoryMovement(
            item_type="vehicle",
            vehicle_id=vehicle.id,
            movement_type="initial_stock",
            quantity_delta=1,
            previous_stock=0,
            new_stock=1,
            notes=f"Vehicle {vehicle.sku} added to inventory",
            performed_by=actor.id,
        )
    )

    record_audit_log(
        db,
        actor_id=actor.id,
        action="VEHICLE_CREATED",
        entity_type="vehicle",
        entity_id=str(vehicle.id),
        after_state={"sku": vehicle.sku, "brand": vehicle.brand, "model": vehicle.model, "price": str(vehicle.price)},
        ip_address=ip_address,
    )
    db.commit()
    return get_vehicle_by_id(db, vehicle.id)


def update_vehicle(
    db: Session,
    vehicle_id: uuid.UUID,
    payload: VehicleUpdateRequest,
    actor: User,
    ip_address: str | None = None,
) -> VehicleOut:
    vehicle = (
        db.query(Vehicle)
        .options(joinedload(Vehicle.images))
        .filter(Vehicle.id == vehicle_id)
        .first()
    )
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")

    before = {"status": vehicle.status, "price": str(vehicle.price), "is_featured": vehicle.is_featured}
    update_data = payload.model_dump(exclude_unset=True, exclude={"images"})
    new_status = update_data.get("status")
    if new_status and new_status != vehicle.status:
        active = (
            db.query(Reservation)
            .filter(Reservation.vehicle_id == vehicle.id, Reservation.status.in_(["pending", "confirmed"]))
            .first()
        )
        if active and new_status != "reserved":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"This unit is held by reservation {active.reference_code}. "
                "Release or cancel that reservation in Sales first.",
            )
    for field, val in update_data.items():
        setattr(vehicle, field, val)

    if payload.images is not None:
        vehicle.images.clear()
        db.flush()
        for idx, img in enumerate(payload.images):
            db.add(
                VehicleImage(
                    vehicle_id=vehicle.id,
                    image_url=img.image_url.strip(),
                    is_primary=img.is_primary or idx == 0,
                    sort_order=img.sort_order if img.sort_order else idx,
                )
            )

    record_audit_log(
        db,
        actor_id=actor.id,
        action="VEHICLE_UPDATED",
        entity_type="vehicle",
        entity_id=str(vehicle.id),
        before_state=before,
        after_state={"status": vehicle.status, "price": str(vehicle.price), "is_featured": vehicle.is_featured},
        ip_address=ip_address,
    )
    db.commit()
    return get_vehicle_by_id(db, vehicle.id)


def list_parts(
    db: Session,
    *,
    public_only: bool = False,
    category: str | None = None,
    search: str | None = None,
) -> list[PartOut]:
    query = db.query(Part)
    if public_only:
        query = query.filter(Part.is_active.is_(True))
    if category:
        query = query.filter(Part.category == category)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            (Part.name.ilike(term)) | (Part.sku.ilike(term)) | (Part.compatible_with.ilike(term))
        )
    parts = query.order_by(Part.created_at.desc()).all()
    return [serialize_part(p) for p in parts]


def get_part_by_id(db: Session, part_id: uuid.UUID) -> PartOut:
    # Discontinued parts stay viewable so customers can revisit what they ordered
    part = db.query(Part).filter(Part.id == part_id).first()
    if not part:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Part not found")
    return serialize_part(part)


def create_part(
    db: Session,
    payload: PartCreateRequest,
    actor: User,
    ip_address: str | None = None,
) -> PartOut:
    normalized_sku = payload.sku.strip().upper()
    if db.query(Part).filter(Part.sku == normalized_sku).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Part SKU already exists")

    part = Part(
        sku=normalized_sku,
        name=payload.name.strip(),
        category=payload.category.strip(),
        compatible_with=payload.compatible_with,
        price=payload.price,
        stock_quantity=payload.stock_quantity,
        reorder_level=payload.reorder_level,
        image_url=payload.image_url,
        description=payload.description,
        is_active=payload.is_active,
    )
    db.add(part)
    db.flush()

    if part.stock_quantity > 0:
        db.add(
            InventoryMovement(
                item_type="part",
                part_id=part.id,
                movement_type="initial_stock",
                quantity_delta=part.stock_quantity,
                previous_stock=0,
                new_stock=part.stock_quantity,
                notes="Initial part inventory",
                performed_by=actor.id,
            )
        )

    record_audit_log(
        db,
        actor_id=actor.id,
        action="PART_CREATED",
        entity_type="part",
        entity_id=str(part.id),
        after_state={"sku": part.sku, "name": part.name, "stock": part.stock_quantity},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(part)
    return serialize_part(part)


def update_part(
    db: Session,
    part_id: uuid.UUID,
    payload: PartUpdateRequest,
    actor: User,
    ip_address: str | None = None,
) -> PartOut:
    part = db.query(Part).filter(Part.id == part_id).first()
    if not part:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Part not found")

    before = {"price": str(part.price), "is_active": part.is_active}
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(part, field, val)

    record_audit_log(
        db,
        actor_id=actor.id,
        action="PART_UPDATED",
        entity_type="part",
        entity_id=str(part.id),
        before_state=before,
        after_state={"price": str(part.price), "is_active": part.is_active},
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(part)
    return serialize_part(part)


def adjust_part_stock(
    db: Session,
    part_id: uuid.UUID,
    payload: PartStockAdjustRequest,
    actor: User,
    ip_address: str | None = None,
) -> PartOut:
    if payload.quantity_delta == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Quantity change cannot be zero")

    part = db.query(Part).filter(Part.id == part_id).with_for_update().first()
    if not part:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Part not found")

    prev_stock = part.stock_quantity
    new_stock = prev_stock + payload.quantity_delta
    if new_stock < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient stock ({prev_stock} available) for delta {payload.quantity_delta}",
        )

    part.stock_quantity = new_stock
    db.add(
        InventoryMovement(
            item_type="part",
            part_id=part.id,
            movement_type=payload.movement_type,
            quantity_delta=payload.quantity_delta,
            previous_stock=prev_stock,
            new_stock=new_stock,
            notes=payload.notes,
            performed_by=actor.id,
        )
    )

    record_audit_log(
        db,
        actor_id=actor.id,
        action="PART_STOCK_ADJUSTED",
        entity_type="part",
        entity_id=str(part.id),
        before_state={"stock_quantity": prev_stock},
        after_state={
            "sku": part.sku,
            "movement_type": payload.movement_type,
            "delta": payload.quantity_delta,
            "stock_quantity": new_stock,
        },
        ip_address=ip_address,
    )
    db.commit()
    db.refresh(part)
    return serialize_part(part)


def list_inventory_movements(db: Session, limit: int = 80) -> list[InventoryMovementOut]:
    rows = (
        db.query(InventoryMovement, Vehicle, Part, User)
        .outerjoin(Vehicle, InventoryMovement.vehicle_id == Vehicle.id)
        .outerjoin(Part, InventoryMovement.part_id == Part.id)
        .outerjoin(User, InventoryMovement.performed_by == User.id)
        .order_by(InventoryMovement.created_at.desc())
        .limit(min(limit, 200))
        .all()
    )
    results: list[InventoryMovementOut] = []
    for mov, veh, part, actor in rows:
        if veh:
            label = f"{veh.sku} ({veh.year} {veh.brand} {veh.model})"
        elif part:
            label = f"{part.sku} ({part.name})"
        else:
            label = mov.item_type
        results.append(
            InventoryMovementOut(
                id=mov.id,
                item_type=mov.item_type,
                vehicle_id=mov.vehicle_id,
                part_id=mov.part_id,
                item_label=label,
                movement_type=mov.movement_type,
                quantity_delta=mov.quantity_delta,
                previous_stock=mov.previous_stock,
                new_stock=mov.new_stock,
                notes=mov.notes,
                performed_by_name=actor.full_name if actor else "System",
                created_at=mov.created_at,
            )
        )
    return results
