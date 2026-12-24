import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, Field


class VehicleImageIn(BaseModel):
    image_url: str = Field(..., min_length=5)
    is_primary: bool = False
    sort_order: int = 0


class VehicleImageOut(BaseModel):
    id: uuid.UUID
    image_url: str
    is_primary: bool
    sort_order: int


class VehicleCreateRequest(BaseModel):
    sku: str = Field(..., min_length=2, max_length=50)
    category: str = Field(..., pattern="^(car|motorcycle)$")
    condition: str = Field(..., pattern="^(brand_new|second_hand)$")
    brand: str = Field(..., min_length=1, max_length=80)
    model: str = Field(..., min_length=1, max_length=120)
    year: int = Field(..., ge=1980, le=2030)
    price: Decimal = Field(..., gt=0)
    status: str = Field(default="available", pattern="^(available|reserved|sold|maintenance)$")
    description: str | None = None
    specs: dict[str, Any] = Field(default_factory=dict)
    is_featured: bool = False
    images: list[VehicleImageIn] = Field(default_factory=list)


class VehicleUpdateRequest(BaseModel):
    category: str | None = Field(default=None, pattern="^(car|motorcycle)$")
    condition: str | None = Field(default=None, pattern="^(brand_new|second_hand)$")
    brand: str | None = Field(default=None, min_length=1, max_length=80)
    model: str | None = Field(default=None, min_length=1, max_length=120)
    year: int | None = Field(default=None, ge=1980, le=2030)
    price: Decimal | None = Field(default=None, gt=0)
    status: str | None = Field(default=None, pattern="^(available|reserved|sold|maintenance)$")
    description: str | None = None
    specs: dict[str, Any] | None = None
    is_featured: bool | None = None
    images: list[VehicleImageIn] | None = None


class VehicleOut(BaseModel):
    id: uuid.UUID
    sku: str
    category: str
    condition: str
    brand: str
    model: str
    year: int
    price: Decimal
    status: str
    description: str | None
    specs: dict[str, Any]
    is_featured: bool
    images: list[VehicleImageOut]
    created_at: datetime


class PartCreateRequest(BaseModel):
    sku: str = Field(..., min_length=2, max_length=50)
    name: str = Field(..., min_length=2, max_length=150)
    category: str = Field(..., min_length=2, max_length=60)
    compatible_with: str | None = Field(default=None, max_length=200)
    price: Decimal = Field(..., gt=0)
    stock_quantity: int = Field(default=0, ge=0)
    reorder_level: int = Field(default=5, ge=0)
    image_url: str | None = None
    description: str | None = None
    is_active: bool = True


class PartUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    category: str | None = Field(default=None, min_length=2, max_length=60)
    compatible_with: str | None = Field(default=None, max_length=200)
    price: Decimal | None = Field(default=None, gt=0)
    reorder_level: int | None = Field(default=None, ge=0)
    image_url: str | None = None
    description: str | None = None
    is_active: bool | None = None


class PartOut(BaseModel):
    id: uuid.UUID
    sku: str
    name: str
    category: str
    compatible_with: str | None
    price: Decimal
    stock_quantity: int
    reorder_level: int
    is_low_stock: bool
    image_url: str | None
    description: str | None
    is_active: bool
    created_at: datetime


class PartStockAdjustRequest(BaseModel):
    movement_type: str = Field(..., pattern="^(restock|adjustment|damage)$")
    quantity_delta: int = Field(..., ne=0)
    notes: str | None = None


class InventoryMovementOut(BaseModel):
    id: uuid.UUID
    item_type: str
    vehicle_id: uuid.UUID | None
    part_id: uuid.UUID | None
    item_label: str
    movement_type: str
    quantity_delta: int
    previous_stock: int
    new_stock: int
    notes: str | None
    performed_by_name: str | None
    created_at: datetime
