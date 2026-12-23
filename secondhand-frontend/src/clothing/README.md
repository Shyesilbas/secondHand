# Clothing Catalog UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`listing`](../../../src/main/java/com/serhat/secondhand/listing/README.md)
> - **Architecture Deep Dive:** [`docs/catalog-and-category-polymorphism.md`](../../../docs/catalog-and-category-polymorphism.md)

## 1. Executive Summary & Catalog Scope
The `clothing` module manages fashion, footwear, and accessory listings across 59 distinct garment categories grouped into 3 overarching departments:
- **`APPAREL`** (Giyim: Üst Giyim, Alt Giyim, Dış Giyim, Elbise, Takım Elbise)
- **`FOOTWEAR`** (Ayakkabı: Spor Ayakkabı, Bot, Çizme, Topuklu, Sandalet)
- **`ACCESSORY`** (Aksesuar: Çanta, Kemer, Şapka, Atkı, Güneş Gözlüğü)

It features audience-driven size system adaptation, mandatory defect disclosure for flawed items, and garment measurement attributes.

## 2. React Query Keys

No keys of its own. Attribute definitions are read with the shared options of `listing/services/catalogAttributeQuery.js`; type and enum data come from `useEnums`.

## 3. Size Systems & Audience Cascades

### Shared Size Systems (`data/common/sizes.json`)
The form dynamically offers size values based on the target `audience` and garment `group`:
- Systems: `LETTER`, `WOMEN_NUMERIC`, `MEN_NUMERIC`, `JEANS`, `SHOE_EU`, `KIDS_SHOE_EU`, `KIDS_AGE`, `BABY_MONTHS`, `ONE_SIZE`. Their values live only in `sizes.json`; read them there instead of copying them here.

### Audience Restrictions
- Audiences: `WOMEN`, `MEN`, `UNISEX`, `GIRL`, `BOY`, `BABY`.
- A garment type restricts which audiences it accepts (e.g. Dresses are not offered for MEN).
- Selecting an audience immediately narrows the allowed size systems.

## 4. Form & Defect Disclosure Invariants

1. **Condition Tiers:** `NEW_WITH_TAGS`, `NEW_WITHOUT_TAGS`, `VERY_GOOD`, `GOOD`, `FLAWED`.
2. **Defects:** a `FLAWED` item needs at least one value in the `defects` attribute (values in `data/attributes/clothing.json`); `ClothingTypeRulesValidator` enforces it on the backend.
3. **Garment Measurements (Apparel):**
   - Optional detailed tailoring measurements in centimeters (`chestCm`, `waistCm`, `lengthCm`, `inseamCm`) stored in `attributes`.
