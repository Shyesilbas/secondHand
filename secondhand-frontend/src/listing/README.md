# Listing UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`listing`](../../../src/main/java/com/serhat/secondhand/listing/README.md)
> - **Architecture Deep Dive:** [`docs/catalog-and-category-polymorphism.md`](../../../docs/catalog-and-category-polymorphism.md)
> - **Architecture Deep Dive:** [`docs/social-proof-and-urgency-metrics-architecture.md`](../../../docs/social-proof-and-urgency-metrics-architecture.md)

## 1. Executive Summary & Route Map

| Path | Page | Access |
|---|---|---|
| `/listings` | `ListingsPage` | Public |
| `/listings/:id` | `ListingDetailPage` | Public |
| `/listings/:id/edit` | `EditListingPage` | Protected |
| `/listings/create` | `CreateListingPage` | Protected |
| `/listings/prefilter` | `ListingsPrefilterPage` | Public |
| `/my-listings` | `MyListingsPage` | Protected |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.catalog.attributes(vertical, typeId)` | `catalogAttributeQuery.js` |
| `QUERY_KEYS.exchangeRate(currency, selected)` | `ExchangeRatesTab.jsx` |
| `QUERY_KEYS.listingStatistics` | `useListingStatistics.js` |
| `QUERY_KEYS.listings.byNo(searchUpper)` | `useListingSearch.js` |
| `QUERY_KEYS.listings.detail(listingId)` | `useListingData.js` |
| `QUERY_KEYS.listings.edit(id)` | `EditListingPage.jsx` |
| `QUERY_KEYS.listings.filtered({ ...filterHook.cleanedFilters, userId: user?.id || null })` | `useListingEngine.js` |
| `QUERY_KEYS.listings.mine(user?.id, { page: filterHook.cleanedFilters?.page ?? 0, size: filterHook.cleanedFilters?.size ?? LISTING_DEFAULTS.FILTER_PAGE_SIZE, listingType: filterHook.cleanedFilters?.listingType || null, title: filterHook.cleanedFilters?.title || null, status: filterHook.mineStatus || null, })` | `useListingEngine.js` |
| `QUERY_KEYS.listings.priceHistory(listingId)` | `usePriceHistory.js` |
| `QUERY_KEYS.listings.similar(currentListing)` | `SimilarListings.jsx` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.listings.all` | `EditListingPage.jsx` |
| `QUERY_KEYS.listings.mineAll` | `MyListingsPage.jsx` |

## 3. Form & Dynamic Attribute Engine

### Polymorphic Form Architecture
- Form fields assemble from the selected vertical's config in `listing/config/` (`vehicleConfig`, `electronicsConfig`, `realEstateConfig`, `booksConfig`, `clothingConfig`, `sportsConfig`), looked up through `listingTypeConfig` (`listingConfig.js`).
- Per-type field rules (REQUIRED, OPTIONAL, HIDDEN) come from the backend catalog (`/api/v1/catalog/{vertical}/...`, `fieldRules`) and decide which spec fields appear (vertical `*CatalogUtils.js`).

### Shared Building Blocks
- `listing/config/listingTypeMeta.js`: name, icon and description of each type without the heavy form configs; the header and other first-load code use this file, never `listingConfig.js`.
- `listing/services/catalogAttributeQuery.js` (`createCatalogAttributeQuery`): one cached attribute request per vertical and type, shared by the form and the detail page.
- `listing/config/listingFormCopy.js` and `detailLabel`: display text of form, detail, filter and comparison labels; the English `label` in a config is only the lookup fallback.

### Dynamic Attributes (`listings.attributes`)
- Attributes configured in `listing_attribute_definitions` render via `<ListingAttributeSection>`.
- Vehicle damage states render via `<DamageMapField>`, serializing painted/replaced part states into the attributes JSON.
- Empty attribute values are dropped before form submission; updates send the full attribute map.

### Publishing Flow & Fee Settlement
- `GenericListingForm` submits with intent `DRAFT` or `PUBLISH`; a draft returns to `/my-listings`.
- Publishing a fee-bearing type continues to `/payments/listing-fee?listingId=<id>` (`ROUTES.PAY_LISTING_FEE`); other types are published at once (see listing fee scope below).
- An unfinished form is kept under `STORAGE_KEYS.listingDraft(type)` until it is submitted.

### My Listings Bulk Status
- `MyListingsPage` select mode puts `ListingCard` in `isSelectable` mode; `MyListingsBulkBar` offers select all for the visible page and the batch status actions.
- Selection maps id to status and survives page changes; "select all my listings" loads every match of the current filter from `listingService.getMyListingSelection`. A selection belongs to the filter it was made under and reads as empty once the filter changes.
- An action is enabled only when every selected listing allows its transition, because `listingService.updateBatchStatus` is all or nothing on the backend.
- "Update status" in the header opens `MyListingsStatusModal`: reactivate every inactive listing or deactivate every active one (`listingService.reactivateAllInactive` / `deactivateAllActive`), independent of select mode and paging.

- **Listing fee scope:** `GenericListingForm` and `useListingActions` read `requiresListingFee` from `enums.listingFeeConfig.feeBearingTypes`; fee-bearing types (vehicle, real estate) take the fee payment step, other types publish directly via `listingService.publishListing` and show an info note linking to the fees page.
