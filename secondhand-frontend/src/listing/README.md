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
| `QUERY_KEYS.listings.byNo(activeTerm)` | `useListingSearch.js` |
| `QUERY_KEYS.listings.detail(listingId)` | `useListingData.js` |
| `QUERY_KEYS.listings.edit(id)` | `EditListingPage.jsx` |
| `QUERY_KEYS.listings.filtered({ ...cleanedFilters, userId: user?.id || null })` | `useListingEngine.js` |
| `QUERY_KEYS.listings.mine(user?.id, { page: cleanedFilters.page, size: cleanedFilters.size, listingType: cleanedFilters.listingType || null, title: cleanedFilters.title || null, status: mineStatus || null, })` | `useListingEngine.js` |
| `QUERY_KEYS.listings.priceHistory(listingId)` | `usePriceHistory.js` |
| `QUERY_KEYS.listings.similar(currentListing)` | `SimilarListings.jsx` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.listings.all` | `EditListingPage.jsx` |
| `QUERY_KEYS.listings.mineAll` | `MyListingsPage.jsx` |

## 3. Listing Pages: State in the URL

- `listing/filters/filterUrlParams.js` turns the address into filters and back; `useListingFilters` reads from it and changes it by navigating. There is no copy in component state, so Back, refresh and a shared link reopen the same list.
- Parameters: `category`, `q`, `page` (1-based), `sort` (`price-asc`), `status` (My Listings only) and one parameter per filter under its filter key; a multi-select repeats its parameter. Defaults are left out; a default the user cleared stays as an empty parameter. A new field in `filterConfigs.js` works without extra code.
- Filter, sort, category and page changes add a history entry; typing in the search box replaces it. Sorting and filtering keep the search term; changing or resetting the category filters clears it.
- **Listing number:** a term of 8 capital letters or digits is looked up by number as well as by title, because the two cannot be told apart. A hit replaces the list, a miss leaves the title results.
- The filter drawer applies on "Apply" and closes below `lg`, where it covers the results; from `lg` up it is docked.
- A failed list request shows `ErrorState` with a retry and hides the result count, never the empty state.

## 4. Form & Dynamic Attribute Engine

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
- **Unfinished form:** `listing/utils/listingDraft.js` keeps the form, its step and its category answers per account and type (`STORAGE_KEYS.listingDraft`) for 30 days, until it is submitted or discarded. `CreateListingPage` restores it when the seller returns with the same category answers (refresh, Back) and offers "start over"; with other answers it asks first, because the new form would save over it.

### Listing Detail Page
- `ListingDetailPage` has one surface for specs, description, Aura and reviews, and one for `ListingBuyBox`; actions a guest cannot do open the login prompt (`useLoginPrompt`).
- `GenericListingDetails` shows every group of `detailsSchema` under its heading and leaves out fields without a value.
- A listing with quantity 0 offers no cart or offer action. Vehicles and real estate show no unit count.
- `useRecentlyViewed` always changes the stored list, and every user of the hook in the tab follows it.

### My Listings Bulk Status
- `MyListingsPage` select mode puts `ListingCard` in `isSelectable` mode; `MyListingsBulkBar` offers select all for the visible page and the batch status actions.
- Selection maps id to status and survives page changes; "select all my listings" loads every match of the current filter from `listingService.getMyListingSelection`. A selection belongs to the filter it was made under and reads as empty once the filter changes.
- An action is enabled only when every selected listing allows its transition, because `listingService.updateBatchStatus` is all or nothing on the backend.
- "Update status" in the header opens `MyListingsStatusModal`: reactivate every inactive listing or deactivate every active one (`listingService.reactivateAllInactive` / `deactivateAllActive`), independent of select mode and paging.

- **Listing fee scope:** `GenericListingForm` and `useListingActions` read `requiresListingFee` from `enums.listingFeeConfig.feeBearingTypes`; fee-bearing types (vehicle, real estate) take the fee payment step, other types publish directly via `listingService.publishListing` and show an info note linking to the fees page.
