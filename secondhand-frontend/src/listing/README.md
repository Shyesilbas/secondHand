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
| `/listings/prefilter` (`?category=<TYPE>` starts at that category's questions, `?flow=create` leads to the listing form) | `ListingsPrefilterPage` | Public |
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
- `FilterSidebar` is a plain column beside the results from `lg` up and a drawer below, where "Apply" also closes it. `FilterStatus` shows every active filter and the search term as a chip that removes itself.
- The browse page has no search box of its own: the header search writes `q`. My Listings keeps one, because it searches only the seller's listings.
- A failed list request shows `ErrorState` with a retry and hides the result count, never the empty state.

## 4. Form & Dynamic Attribute Engine

### Polymorphic Form Architecture
- Form fields assemble from the selected vertical's config in `listing/config/` (`vehicleConfig`, `electronicsConfig`, `realEstateConfig`, `booksConfig`, `clothingConfig`, `sportsConfig`), looked up through `listingTypeConfig` (`listingConfig.js`).
- Per-type field rules (REQUIRED, OPTIONAL, HIDDEN) come from the backend catalog (`/api/v1/catalog/{vertical}/...`, `fieldRules`) and decide which spec fields appear (vertical `*CatalogUtils.js`).

### Shared Building Blocks
- `listing/config/listingTypeMeta.js`: name, icon and description of each type without the heavy form configs; the header and other first-load code use this file, never `listingConfig.js`.
- `listing/services/catalogAttributeQuery.js` (`createCatalogAttributeQuery`): one cached attribute request per vertical and type, shared by the form and the detail page.
- `listing/config/listingFormCopy.js` and `detailLabel`: display text of form, detail, filter and comparison labels; the English `label` in a config is only the lookup fallback.

### Form Screens
- **Category questions:** `ListingPrefilterSelectionFlow` shows `CategoryTiles` (plain rows with the icons of `listingTypeMeta.js`), then one question per step. `PrefilterOptions` picks the layout from the option count: rows, pills or letter columns.
- **New listing:** `GenericListingForm` in `ListingWizard`, step by step with a live `ListingPreviewPanel`, ending in `ListingReview`. Answers of the category screen are listed under the title and not asked again.
- **Existing listing:** the same sections on one page in `ListingEditor`. An invalid submit scrolls to the first faulty field; in the wizard it opens that field's step first (`onInvalid` of `useFormSubmission`).
- `ListingField` draws a config field; short option lists are pills, longer ones a dropdown. A field whose `lockedWhen(ctx)` is true comes from the catalog and is shown as a fact (`LockedFacts`), not as an input.
- **Quick edit:** `ListingQuickEdit` is the price and stock dialog of the low-stock list in `MyListingsPage`.

### Dynamic Attributes (`listings.attributes`)
- Attributes configured in `listing_attribute_definitions` render via `<ListingAttributeSection>`.
- Vehicle damage states render via `<DamageMapField>`, serializing painted/replaced part states into the attributes JSON. `CarDamageMap` draws the parts it knows; a key or value it does not know switches the field to a plain list (`canDrawDamageMap`).
- Empty attribute values are dropped before form submission; updates send the full attribute map.

### Publishing Flow & Fee Settlement
- `GenericListingForm` submits with intent `DRAFT` or `PUBLISH`; a draft returns to `/my-listings`.
- Publishing a fee-bearing type continues to `/payments/listing-fee?listingId=<id>` (`ROUTES.PAY_LISTING_FEE`); other types are published at once (see listing fee scope below).
- **Unfinished form:** `listing/utils/listingDraft.js` keeps the form, its step and its category answers per account and type (`STORAGE_KEYS.listingDraft`) for 30 days, until it is submitted or discarded. `CreateListingPage` restores it when the seller returns with the same category answers (refresh, Back) and offers "start over"; with other answers it asks first, because the new form would save over it.

### Listing Detail Page
- `ListingDetailPage` has no cards: the square photo (`ListingGallery`, thumbnails below) beside `ListingBuyBox`, then sections separated by space. Actions a guest cannot do open the login prompt (`useLoginPrompt`).
- `GenericListingDetails` shows every group of `detailsSchema` under its heading and leaves out fields without a value.
- A listing with quantity 0 offers no cart or offer action. Vehicles and real estate show no unit count.
- `useRecentlyViewed` always changes the stored list, and every user of the hook in the tab follows it.

### Listing Card
- `ListingCard` has no box: a square photo shown whole (`fitCloudinaryUrl` fills the rest with the photo's edge color), then price, title and one metadata line. The favorite button (owner: manage button) is always visible; "add to cart" shows on hover, or as a round button on touch.
- `ListingCardMenu` holds quick view, offer, add to list and compare. It is hidden on touch, where the listing page has these actions.
- `SkeletonCard` mirrors the card's geometry; change both together.

### My Listings Bulk Status
- `MyListingsPage` select mode puts `ListingCard` in `isSelectable` mode; `MyListingsBulkBar` offers select all for the visible page and the batch status actions.
- Selection maps id to status and survives page changes; "select all my listings" loads every match of the current filter from `listingService.getMyListingSelection`. A selection belongs to the filter it was made under and reads as empty once the filter changes.
- An action is enabled only when every selected listing allows its transition, because `listingService.updateBatchStatus` is all or nothing on the backend.
- "Update status" in the header opens `MyListingsStatusModal`: reactivate every inactive listing or deactivate every active one (`listingService.reactivateAllInactive` / `deactivateAllActive`), independent of select mode and paging.

- **Listing fee scope:** `GenericListingForm` and `useListingActions` read `requiresListingFee` from `enums.listingFeeConfig.feeBearingTypes`; fee-bearing types (vehicle, real estate) take the fee payment step, other types publish directly via `listingService.publishListing` and show an info note linking to the fees page.
