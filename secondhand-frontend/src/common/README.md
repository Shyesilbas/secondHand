# Common & Shared Infrastructure UI Module

Core foundation for the frontend application: HTTP networking, authentication interceptors, design tokens, route guards, layout primitives, and shared UI components.

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`core`](../../../src/main/java/com/serhat/secondhand/core/README.md)
> - **Architecture Deep Dive:** [`docs/error-handling-and-contract-architecture.md`](../../../docs/error-handling-and-contract-architecture.md)
> - **Architecture Deep Dive:** [`docs/frontend-architecture-and-state-management.md`](../../../docs/frontend-architecture-and-state-management.md)

## 1. Overview

| Area | Files |
|---|---|
| HTTP | `services/api/request.js`, `config.js` (`REQUEST_TIMEOUT_MS`, `UPLOAD_TIMEOUT_MS`), `interceptors.js`; `services/imageUploadService.js` for every image upload |
| Constants | `constants/queryKeys.js`, `storageKeys.js`, `time.js`, `routes.js`, `apiEndpoints.js`, `appPages.js` |
| Hooks | `useStompConnection`, `useEnums`, `useLocationOptions`, `useBadgeCounts`, `usePlan`, `useDebouncedValue`, `useClickOutside`, `useEscapeKey` |
| Text and format | `utils/locale.js`, `utils/dateFormat.js`, `formatters.js`, `utils/phoneFormatter.js`, `utils/errorUtils.js` |
| Header | `Header.jsx`; below `lg` only inbox, cart, profile and the menu button stay in the row, and `HeaderMobileMenu` holds the rest (orders, favorites, payments, theme, language). `useOrderAttention` marks the menu button when an order waits for the user |
| Category bar | `CategorySubHeader.jsx`: links on the home, listings and listing detail pages, with the current category marked. From `lg` up it stays under the header, so anything sticky on those pages starts at `top-28` (`h-below-categories`); elsewhere at `top-16` (`h-below-header`). Below `lg` it scrolls away |
| Footer | `Footer.jsx`: links by topic plus the legal documents, whose texts are requested on the first click (`agreementsQuery`). Fees are only linked; the amounts live on `/fees` |
| Layout and UI | `MainLayout`, `AuthLayout`, `PageContainer`, `BrandMark` (the only logo); primitives in `components/ui`, form styles in `components/forms` |

## 2. Route Map & Entry Points

All routes live in `common/routes/AppRoutes.jsx` with paths from `common/constants/routes.js` (`ROUTES`). Each module README lists its own routes.

| Guard / Layout | Behavior |
|---|---|
| `ProtectedRoute` | Guests get the login prompt (`useLoginPrompt`); cancelling navigates to `/`. |
| `PublicRoute` | Authenticated users are redirected to `location.state.from` or `/`. |
| `AdminRoute` | Reads the separate admin session (`useAdminAuth`); without it, goes to `/admin/login` (with `state.from`). |
| `MainLayout` / `AuthLayout` | App shell for feature pages / auth screens (login, register, OAuth callbacks, forgot password). |
| `LazyOutlet` | Outlet with its own `Suspense` (`RouteLoader`), so the layout stays while a page chunk loads. |

**Scroll:** `ScrollManager` opens a new path at the top and returns Back, Forward and a refresh to where that history entry was left (`STORAGE_KEYS.SCROLL_POSITIONS`). When only the search parameters change, scrolling is up to the page. Pages do not scroll to the top on mount themselves.

## 3. Rules

- **No direct Axios:** application requests go through `request.js`; the one exception is the refresh call inside `interceptors.js`.
- **Query keys:** every key is built in `QUERY_KEYS` (admin panel: `ADMIN_QUERY_KEYS`). Invalidate with the shortest key that covers the change, for example `QUERY_KEYS.listings.all`. ESLint rejects a literal array.
- **Storage keys and durations:** `STORAGE_KEYS` for every `localStorage` / `sessionStorage` / `cacheService` access (ESLint rejects literals); `SECOND_MS`, `MINUTE_MS`, `HOUR_MS`, `DAY_MS` for times.
- **Session:** tokens exist only in `HttpOnly` cookies. `tokenStorage.js` stores the user object without any field whose name contains `password`, `token`, `secret` or `key`.
- **401 refresh:** `singleFlight` in `interceptors.js` runs one refresh at a time; requests that get a 401 meanwhile wait for it and are sent again once. Customer and admin sessions refresh separately.
- **WebSocket:** `useStompConnection` owns connect, exponential backoff and close; features only subscribe in `onConnect` (runs again after each reconnect).
- **Plan limits:** `usePlan` returns backend values; its `PLAN_LIMITS` is shown only until the status request answers.
- **Searchable pages:** `constants/appPages.js` lists nested pages the header search can find by label and keywords.
- **Logging:** `utils/logger.js`; `console` is an ESLint error elsewhere.

## 4. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.ai.summary(targetType, targetId)` | `AuraSummary.jsx` |
| `QUERY_KEYS.badgeCounts(userId)` | `useBadgeCounts.js` |
| `QUERY_KEYS.enums` | `useEnums.js` |
| `QUERY_KEYS.globalSearch(activeTab, term)` | `UnifiedSearchBar.jsx` |
| `QUERY_KEYS.locations.cities` | `useLocationOptions.js` |
| `QUERY_KEYS.locations.districts(cityKey)` | `useLocationOptions.js` |
| `QUERY_KEYS.locations.neighborhoods(districtKey)` | `useLocationOptions.js` |
| `QUERY_KEYS.membership.quote` | `PremiumUpgradeModal.jsx` |
| `QUERY_KEYS.membership.status(user?.id)` | `usePlan.js` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.membership.all` | `PremiumUpgradeModal.jsx` |
| `QUERY_KEYS.membership.statuses` | `usePlan.js` |

## 5. Formatting

- **Phone:** `phoneFormatter.js` (Turkish mobile format).
- **Dates and numbers:** `dateFormat.js` and `formatNumber` follow the active language; `formatCurrency` takes the currency of the record.
