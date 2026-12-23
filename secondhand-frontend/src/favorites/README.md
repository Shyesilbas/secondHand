# Favorites UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`favorite`](../../../src/main/java/com/serhat/secondhand/favorite/README.md)
> - **Architecture Deep Dive:** [`docs/social-proof-and-urgency-metrics-architecture.md`](../../../docs/social-proof-and-urgency-metrics-architecture.md)

Saved listings and the heart button.

## 1. Route Map & Entry Points

| Path | Page | Access |
|---|---|---|
| `/favorites` | `FavoritesPage` | Protected |

- `/favorites?tab=lists` (`ROUTES.FAVORITES_LISTS`) shows the collections of [`favoritelist`](../favoritelist/README.md); `/my-lists` redirects there.
- `FavoriteButton` is used by `ListingCard` and `ListingBuyBox`; it is hidden on the user's own listings.

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.favorites.page(user?.id, currentPage, size)` | `useFavorites.js` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.favorites.all` | `FavoriteButton.jsx` |
| `QUERY_KEYS.favorites.byUser(user?.id)` | `useFavorites.js` |
| `QUERY_KEYS.listings.all` | `FavoriteButton.jsx` |

## 3. Module Rules
- **Guests** get the login prompt (`useLoginPrompt`); no request is sent.
- **Not optimistic:** the heart changes after the backend answers. `FavoriteButton` shows that answer until the refetched listing arrives, then follows the listing again, so every card of the listing agrees.
- **Paging:** zero-based, `FAVORITE_DEFAULTS.PAGE_SIZE` per page.
