# Comparison UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`listing`](../../../src/main/java/com/serhat/secondhand/listing/README.md)
> - **Architecture Deep Dive:** [`docs/catalog-and-category-polymorphism.md`](../../../docs/catalog-and-category-polymorphism.md)

## 1. Scope
Side-by-side comparison of 2 to 4 listings of the same type. `ComparisonProvider` holds the selection; `CompareFloatingBar` and `CompareModal` are loaded lazily in `App.jsx`; `useCompareToggle` adds or removes a listing and shows the messages; `CompareButton` (listing page) and `ListingCardMenu` (cards) use it.

## 2. Module Rules
- **Same type only:** the first listing fixes the type. `addToComparison` returns `limit_reached`, `category_mismatch` or `already_added`, and `useCompareToggle` shows the message.
- **Rows:** `comparisonFieldsConfig.js` defines the shared rows and the rows of each type; labels go through `detailLabel` of the listing module.
- **Storage:** the selection is kept under `STORAGE_KEYS.COMPARISON_ITEMS` with the full listing object, so prices in it are as old as the moment of adding.
