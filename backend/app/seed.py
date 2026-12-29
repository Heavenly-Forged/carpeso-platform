from datetime import date
from decimal import Decimal

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.domains.catalog.models import InventoryMovement, Part, Vehicle, VehicleImage
from app.domains.users.models import Department, Employee, Permission, Role, User

DEPARTMENTS_SEED = [
    ("IT & Systems", "System administration, security, and platform oversight"),
    ("Sales", "Vehicle sales, reservations, test drives, and customer inquiries"),
    ("Inventory & Logistics", "Vehicle and parts catalog, stock control, and vehicle prep"),
    ("Accounting & Finance", "Payment verification, invoices, receipts, and expenses"),
    ("Human Resources", "Employee records, attendance tracking, and leave management"),
]

PERMISSIONS_SEED = [
    ("users:manage", "admin", "Create, activate/deactivate, and manage user accounts"),
    ("roles:manage", "admin", "Create and configure roles and permissions"),
    ("audit:view", "admin", "View system audit logs"),
    ("settings:manage", "admin", "Manage company and system settings"),
    ("catalog:read", "inventory", "View internal vehicle and parts catalog"),
    ("catalog:write", "inventory", "Create and edit vehicles and parts"),
    ("inventory:adjust", "inventory", "Adjust stock levels and record inventory movements"),
    ("reservations:manage", "sales", "Review, confirm, or reject vehicle reservations"),
    ("appointments:manage", "sales", "Manage viewing and test-drive appointments"),
    ("sales:manage", "sales", "Manage vehicle sales and customer inquiries"),
    ("orders:manage", "orders", "Manage parts/accessories orders and fulfillment"),
    ("progress:update_sales", "tracking", "Update sales and release stages on purchase progress"),
    ("progress:update_prep", "tracking", "Update vehicle preparation stage on purchase progress"),
    ("payments:verify", "accounting", "Verify simulated payments and manage financial records"),
    ("accounting:manage", "accounting", "Manage invoices, receipts, expenses, and financial reports"),
    ("hr:manage", "hris", "Manage employee records, attendance, and leave approvals"),
    ("employee:self_service", "employee", "Access shared employee portal, personal attendance, and leave"),
]

ROLE_PERMISSIONS_MAP = {
    "Superadmin": [p[0] for p in PERMISSIONS_SEED],
    "Accounting": ["payments:verify", "accounting:manage", "employee:self_service"],
    "HR Manager": ["hr:manage", "employee:self_service"],
    "Sales Manager": [
        "catalog:read",
        "reservations:manage",
        "appointments:manage",
        "sales:manage",
        "orders:manage",
        "progress:update_sales",
        "employee:self_service",
    ],
    "Sales Employee": [
        "catalog:read",
        "reservations:manage",
        "appointments:manage",
        "sales:manage",
        "progress:update_sales",
        "employee:self_service",
    ],
    "Inventory Manager": [
        "catalog:read",
        "catalog:write",
        "inventory:adjust",
        "orders:manage",
        "progress:update_prep",
        "employee:self_service",
    ],
    "Inventory Employee": [
        "catalog:read",
        "catalog:write",
        "inventory:adjust",
        "progress:update_prep",
        "employee:self_service",
    ],
    "Customer": [],
}

VEHICLES_SEED = [
    {
        "sku": "VEH-CAR-001",
        "category": "car",
        "condition": "brand_new",
        "brand": "Toyota",
        "model": "GR86 Premium",
        "year": 2026,
        "price": Decimal("2450000.00"),
        "status": "available",
        "is_featured": True,
        "description": "Rear-wheel-drive sports coupe tuned for pure handling and track responsiveness.",
        "specs": {
            "engine": "2.4L Naturally Aspirated Boxer-4",
            "horsepower": "228 hp",
            "transmission": "6-Speed Manual",
            "fuel_type": "Gasoline",
            "mileage": "12 km",
            "color": "Track bRed",
        },
        "image": "https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=1200&q=80",
    },
    {
        "sku": "VEH-CAR-002",
        "category": "car",
        "condition": "second_hand",
        "brand": "Honda",
        "model": "Civic RS Turbo",
        "year": 2023,
        "price": Decimal("1380000.00"),
        "status": "available",
        "is_featured": True,
        "description": "CARPESO 150-point certified pre-owned unit with full service history and pristine interior.",
        "specs": {
            "engine": "1.5L VTEC Turbo",
            "horsepower": "176 hp",
            "transmission": "CVT with Paddle Shifters",
            "fuel_type": "Gasoline",
            "mileage": "18,400 km",
            "color": "Crystal Black Pearl",
        },
        "image": "https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?auto=format&fit=crop&w=1200&q=80",
    },
    {
        "sku": "VEH-MOTO-001",
        "category": "motorcycle",
        "condition": "brand_new",
        "brand": "Yamaha",
        "model": "YZF-R7",
        "year": 2026,
        "price": Decimal("569000.00"),
        "status": "available",
        "is_featured": True,
        "description": "Supersport middleweight built around the torque-rich 689cc CP2 crossplane engine.",
        "specs": {
            "engine": "689cc Liquid-Cooled Parallel Twin",
            "horsepower": "73.4 hp",
            "transmission": "6-Speed w/ Assist & Slipper Clutch",
            "fuel_type": "Gasoline",
            "mileage": "0 km",
            "color": "Performance Black",
        },
        "image": "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=1200&q=80",
    },
    {
        "sku": "VEH-MOTO-002",
        "category": "motorcycle",
        "condition": "second_hand",
        "brand": "Kawasaki",
        "model": "Ninja ZX-6R",
        "year": 2022,
        "price": Decimal("515000.00"),
        "status": "available",
        "is_featured": False,
        "description": "Certified low-mileage 636cc inline-four supersport inspected by CARPESO master technicians.",
        "specs": {
            "engine": "636cc Liquid-Cooled Inline-4",
            "horsepower": "128 hp",
            "transmission": "6-Speed w/ Kawasaki Quick Shifter",
            "fuel_type": "Gasoline",
            "mileage": "7,900 km",
            "color": "Metallic Matte Graphene Steel Gray",
        },
        "image": "https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=1200&q=80",
    },
]

PARTS_SEED = [
    {
        "sku": "PRT-BRK-001",
        "name": "Brembo GT Slotted Front Brake Rotor Kit",
        "category": "Brakes",
        "compatible_with": "Toyota GR86 / Subaru BRZ / Civic RS",
        "price": Decimal("28500.00"),
        "stock_quantity": 12,
        "reorder_level": 4,
        "image_url": "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=900&q=80",
        "description": "High-carbon ventilated slotted rotors engineered for fade-free braking.",
    },
    {
        "sku": "PRT-ENG-002",
        "name": "CARPESO Racing Full Synthetic 5W-40 Oil (4L)",
        "category": "Engine",
        "compatible_with": "Performance Cars & 4-Stroke Motorcycles",
        "price": Decimal("3200.00"),
        "stock_quantity": 40,
        "reorder_level": 10,
        "image_url": "https://images.unsplash.com/photo-1635784063388-1ff609731d7d?auto=format&fit=crop&w=900&q=80",
        "description": "Ester-fortified racing synthetic oil for high-RPM thermal stability.",
    },
    {
        "sku": "PRT-WHL-003",
        "name": "Forged Monoblock 18x8.5 Matte Black Wheel Set",
        "category": "Tires & Wheels",
        "compatible_with": "5x114.3 / 5x100 Sport Sedans & Coupes",
        "price": Decimal("64000.00"),
        "stock_quantity": 4,
        "reorder_level": 4,
        "image_url": "https://images.unsplash.com/photo-1578844251758-2f71da64c96f?auto=format&fit=crop&w=900&q=80",
        "description": "Lightweight aerospace-grade forged alloy wheels (set of 4).",
    },
    {
        "sku": "PRT-GER-004",
        "name": "Carbon-Shell ECE 22.06 Full-Face Track Helmet",
        "category": "Gear & Helmets",
        "compatible_with": "Universal Rider Sizing (M / L / XL)",
        "price": Decimal("18900.00"),
        "stock_quantity": 9,
        "reorder_level": 3,
        "image_url": "https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=900&q=80",
        "description": "Aerodynamic 3K carbon fiber shell with Pinlock-ready dark smoke visor.",
    },
]


def run_seed() -> None:
    db = SessionLocal()
    try:
        dept_by_name: dict[str, Department] = {}
        for name, desc in DEPARTMENTS_SEED:
            dept = db.query(Department).filter(Department.name == name).first()
            if not dept:
                dept = Department(name=name, description=desc)
                db.add(dept)
                db.flush()
            dept_by_name[name] = dept

        perm_by_code: dict[str, Permission] = {}
        for code, module, desc in PERMISSIONS_SEED:
            perm = db.query(Permission).filter(Permission.code == code).first()
            if not perm:
                perm = Permission(code=code, module=module, description=desc)
                db.add(perm)
                db.flush()
            perm_by_code[code] = perm

        role_by_name: dict[str, Role] = {}
        for role_name, perm_codes in ROLE_PERMISSIONS_MAP.items():
            role = db.query(Role).filter(Role.name == role_name).first()
            if not role:
                role = Role(
                    name=role_name,
                    description=f"Default {role_name} system role",
                    is_system_role=True,
                )
                db.add(role)
                db.flush()
            role.permissions = [perm_by_code[c] for c in perm_codes]
            role_by_name[role_name] = role

        admin_email = "admin@carpeso.com"
        admin = db.query(User).filter(User.email == admin_email).first()
        if not admin:
            # Never keep a default here: this repository is public.
            if len(settings.SEED_ADMIN_PASSWORD) < 12:
                raise SystemExit(
                    "Set SEED_ADMIN_PASSWORD (at least 12 characters) in backend/.env "
                    "before creating the first administrator."
                )
            admin = User(
                email=admin_email,
                password_hash=hash_password(settings.SEED_ADMIN_PASSWORD),
                full_name="CARPESO System Administrator",
                phone="+63 900 000 0000",
                user_type="employee",
                is_active=True,
            )
            admin.roles = [role_by_name["Superadmin"]]
            db.add(admin)
            db.flush()

        if not admin.employee_profile:
            db.add(
                Employee(
                    user_id=admin.id,
                    department_id=dept_by_name["IT & Systems"].id,
                    employee_code="EMP-0001",
                    position="System Administrator",
                    employment_status="active",
                    hire_date=date.today(),
                )
            )

        # Seed initial showroom vehicles
        for item in VEHICLES_SEED:
            if not db.query(Vehicle).filter(Vehicle.sku == item["sku"]).first():
                veh = Vehicle(
                    sku=item["sku"],
                    category=item["category"],
                    condition=item["condition"],
                    brand=item["brand"],
                    model=item["model"],
                    year=item["year"],
                    price=item["price"],
                    status=item["status"],
                    description=item["description"],
                    specs=item["specs"],
                    is_featured=item["is_featured"],
                )
                db.add(veh)
                db.flush()
                db.add(
                    VehicleImage(
                        vehicle_id=veh.id,
                        image_url=item["image"],
                        is_primary=True,
                        sort_order=0,
                    )
                )
                db.add(
                    InventoryMovement(
                        item_type="vehicle",
                        vehicle_id=veh.id,
                        movement_type="initial_stock",
                        quantity_delta=1,
                        previous_stock=0,
                        new_stock=1,
                        notes="Initial showroom vehicle stock",
                        performed_by=admin.id,
                    )
                )

        # Seed initial parts & gear
        for p_item in PARTS_SEED:
            if not db.query(Part).filter(Part.sku == p_item["sku"]).first():
                part = Part(**p_item)
                db.add(part)
                db.flush()
                db.add(
                    InventoryMovement(
                        item_type="part",
                        part_id=part.id,
                        movement_type="initial_stock",
                        quantity_delta=part.stock_quantity,
                        previous_stock=0,
                        new_stock=part.stock_quantity,
                        notes="Initial parts inventory",
                        performed_by=admin.id,
                    )
                )

        db.commit()
        print("Phase 3 showroom & inventory seed completed successfully.")
    except Exception as exc:
        db.rollback()
        raise exc
    finally:
        db.close()


if __name__ == "__main__":
    run_seed()
