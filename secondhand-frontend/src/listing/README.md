# Listing UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`listing`](../../../src/main/java/com/serhat/secondhand/listing/README.md)
> - **Architecture Deep Dive:** [`docs/catalog-and-category-polymorphism.md`](../../../docs/catalog-and-category-polymorphism.md)
> - **Architecture Deep Dive:** [`docs/social-proof-and-urgency-metrics-architecture.md`](../../../docs/social-proof-and-urgency-metrics-architecture.md)

## 1. Route Map

| Path | Page | Access |
|---|---|---|
| `/listings` | `ListingsPage` | Public |
| `/listings/:id` | `ListingDetailPage` | Public |
| `/listings/:id/edit` | `EditListingPage` | Protected |
| `/listings/create` | `CreateListingPage` | Protected |
| `/listings/prefilter` (`?category=<TYPE>`, `?flow=create`) | `ListingsPrefilterPage` | Public |
| `/my-listings` | `MyListingsPage` | Protected |

## 2. React Query Keys (`src/common/constants/queryKeys.js`)

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.catalog.attributes(vertical, typeId)` | `catalogAttributeQuery.js` |
| `QUERY_KEYS.exchangeRate(currency, selected)` | `ExchangeRatesTab.jsx` |
| `QUERY_KEYS.listingStatistics` | `useListingStatistics.js` |
| `QUERY_KEYS.listings.byNo(activeTerm)` | `useListingSearch.js` |
| `QUERY_KEYS.listings.detail(listingId)` | `useListingData.js` |
| `QUERY_KEYS.listings.edit(id)` | `EditListingPage.jsx` |
| `QUERY_KEYS.listings.filtered(...)` / `.mine(...)` | `useListingEngine.js` |
| `QUERY_KEYS.listings.priceHistory(listingId)` | `usePriceHistory.js` |
| `QUERY_KEYS.listings.similar(currentListing)` | `SimilarListings.jsx` |

Invalidations: `QUERY_KEYS.listings.all` (`EditListingPage.jsx`), `QUERY_KEYS.listings.mineAll` (`MyListingsPage.jsx`).

## 3. URL-Driven Filters & Search

- `listing/filters/filterUrlParams.js` syncs URL <-> filters via `useListingFilters` (no duplicated local state). Params: `category`, `q`, `page` (1-based), `sort`, `status` (My Listings), plus filter keys from `filterConfigs.js` (multi-select repeats params; cleared defaults stay empty).
- Filter/sort/category/page push history; typing in search replaces it. Sorting/filtering preserve `q`; category change/reset clears it.
- **Listing number:** an 8-char uppercase alphanumeric query searches by listing no alongside title; a hit replaces results.
- `FilterSidebar` is a column at `lg+` and a drawer below; `FilterStatus` renders removable filter chips. Browse uses header search (`q`); My Listings keeps its own seller search. Failed requests render `ErrorState` with retry, never empty state.

## 4. Polymorphic Form & Attribute Engine

- **Configs:** vertical configs in `listing/config/` (`vehicleConfig`, `electronicsConfig`, `realEstateConfig`, `booksConfig`, `clothingConfig`, `sportsConfig`) via `listingTypeConfig` (`listingConfig.js`). Per-type `fieldRules` (REQUIRED/OPTIONAL/HIDDEN) come from `/api/v1/catalog/{vertical}/...` (`*CatalogUtils.js`).
- **Shared helpers:** `listingTypeMeta.js` (lightweight metadata for header/first-load; never import `listingConfig.js` there), `createCatalogAttributeQuery` (`catalogAttributeQuery.js`), `listingFormCopy.js` / `detailLabel` (UI copy with config `label` fallback).
- **Screens:** `ListingPrefilterSelectionFlow` (`CategoryTiles`, `PrefilterOptions`) -> `GenericListingForm` in `ListingWizard` (live `ListingPreviewPanel`, `ListingReview`) for create; `ListingEditor` for edit (`useFormSubmission` `onInvalid` jumps to first error step/field). `ListingField` renders pills/dropdowns or `LockedFacts` when `lockedWhen(ctx)` is true.
- **Status & quick edit:** `LISTING_STATUS_META` / `listingStatusLabel` (`types/index.js`); `ListingQuickEdit` (`LowStockPanel`) and `ListingQuickActionsModal` save via `useListingQuickSave`.
- **Dynamic attributes (`listings.attributes`):** rendered via `<ListingAttributeSection>`; vehicle damage uses `<DamageMapField>` / `CarDamageMap` (falls back to list when `canDrawDamageMap` is false). Empty values drop on submit; updates send the full map.
- **Publishing, fees & drafts:** `GenericListingForm` submits `DRAFT` (returns to `/my-listings`) or `PUBLISH`. `requiresListingFee` reads `enums.listingFeeConfig.feeBearingTypes`: fee-bearing types (vehicle, real estate) go to `/payments/listing-fee?listingId=<id>` (`ROUTES.PAY_LISTING_FEE`); others publish directly via `listingService.publishListing` (`useListingActions`). `listingDraft.js` (`STORAGE_KEYS.listingDraft`) persists unfinished drafts per account/type for 30 days.

## 5. Detail, Card & Bulk Actions

- **Detail:** `ListingDetailPage` pairs `ListingGallery` and `ListingBuyBox`, followed by `GenericListingDetails` (`detailsSchema`). Guests hit `useLoginPrompt`; quantity 0 hides cart/offer; vehicles/real estate hide unit count. `useRecentlyViewed` stays synced across the tab.
- **Card:** pricing reads `listingPricing(listing)` (`listingPricing.js`, campaign counts only with `campaignId` and lower price). Grid columns come from `listingGridLayout.js`. `ListingCard` (`fitCloudinaryUrl`, `ListingCardMenu` hidden on touch) and `SkeletonCard` share geometry.
- **Bulk status (`MyListingsPage`):** `useListingSelection` + `MyListingsBulkBar` track id->status across pages (`listingService.getMyListingSelection` for select-all, resets on filter change); actions enable only when all selected allow transition (`listingService.updateBatchStatus`). `MyListingsStatusModal` runs `reactivateAllInactive` / `deactivateAllActive`.
