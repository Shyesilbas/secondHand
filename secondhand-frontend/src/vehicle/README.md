# Vehicle Catalog UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`listing`](../../../src/main/java/com/serhat/secondhand/listing/README.md)
> - **Architecture Deep Dive:** [`docs/catalog-and-category-polymorphism.md`](../../../docs/catalog-and-category-polymorphism.md)

## 1. Executive Summary & Catalog Scope
The `vehicle` module governs automotive listing creation, catalog specification hierarchies, vehicle damage mapping, and spec-driven filters across 4 primary vehicle types:
- **`CAR`** (Otomobil)
- **`COMMERCIAL`** (Hafif Ticari)
- **`TRUCK`** (Ağır Vasıta)
- **`MOTORCYCLE`** (Motosiklet)
*(Note: Bicycles and electric scooters are managed under the Sports vertical).*

## 2. React Query Keys

No keys of its own. Attribute definitions are read with the shared options of `listing/services/catalogAttributeQuery.js`; type and enum data come from `useEnums`.

## 3. Hierarchy Cascades & Spec Snapshotting

### 6-Level Hierarchy Selection
1. **Vehicle Type Selection:** Determines allowed `bodyTypes` and applies field rules (`REQUIRED`, `OPTIONAL`, `HIDDEN`) for engine CC, HP, doors, and fuel type.
2. **Brand -> Model -> Generation Cascade:** Filters options dynamically based on prior selections without reload.
3. **Version Selection (`vehicleVersionId`):**
   - Selecting a verified catalog version automatically populates verified horsepower, torque, fuel type, transmission, and drivetrain specs.
   - Values become read-only verified specs; seller cannot falsely claim conflicting values.
   - If no catalog version is selected, specs remain seller-declared (unverified).

### Damage Map (`DamageMapField`)
- Shown for `CAR` and `COMMERCIAL`; 13 body panels, each `ORIGINAL`, `LOCAL_PAINTED`, `PAINTED` or `CHANGED` (definition in `data/attributes/vehicle.json`).
- Sent as the `damageMap` attribute; panels that were not marked are left out.

## 4. Form & Filter Invariants

1. **Model year:** when an engine version is picked, the year must be inside the years it was sold (`versionYearRange`).
2. **Mileage Formatting:** Mileage inputs use integer parsing with localized thousands separators (e.g. `145.000 km`).
3. **Hidden Fields Suppression:** Fields marked `HIDDEN` for the chosen type (e.g. doors for motorcycles) are cleared and omitted from submission payloads.
