# Favorite Domain

Manages user listing bookmarks (`favorites` table, unique on `(user_id, listing_id)`) and favorite statistics for listing responses (`FavoriteStatsService`).

> [!NOTE]
> **Related Documentation & Runbooks:**
> - **Architecture Deep Dive:** [`docs/social-proof-and-urgency-metrics-architecture.md`](/docs/social-proof-and-urgency-metrics-architecture.md) (batch social proof projections & urgency metrics)
> - **Frontend Module:** [`secondhand-frontend/src/favorites/README.md`](/secondhand-frontend/src/favorites/README.md)
> - **Key Entry Points:** [`FavoriteController`](api/FavoriteController.java) · [`FavoriteService`](application/FavoriteService.java) · [`FavoriteStatsService`](application/FavoriteStatsService.java) · [`ListingAccessService`](application/ListingAccessService.java) · [`FavoriteMapper`](domain/mapper/FavoriteMapper.java)

## Business Rules & Invariants
- **Active State & Self-Favorite Prevention:** Bookmarking requires `ListingStatus.ACTIVE` (`ListingAccessService.validateActive`, `FavoriteErrorCodes.INACTIVE_LISTING`). Users cannot favorite their own listings (`OWN_LISTING`).
- **Idempotency & Concurrency:** Enforced by `UNIQUE (user_id, listing_id)`; a second add returns `ALREADY_FAVORITED` (409) from an existence check, and a parallel request that loses on the unique key throws `BusinessException` with the same code.
- **Change rule:** Never return a `Result` after catching a failed insert inside `@Transactional`: the transaction is already rollback-only and the commit would answer 500.
- **Fail-Safe Seller Notification:** Favoriting dispatches a `LISTING_FAVORITED` alert to the seller via `NotificationEventPublisher`; notification failures are caught and logged so bookmark persistence never rolls back.
- **Change rule:** Favorite stats are not cached. A cached batch of listings cannot be cleared by listing, so every click emptied the cache of all users; `FavoriteStatsService.getFavoriteStatsForListings` answers a page with two indexed queries instead.

## API (`FavoriteController`, `/api/v1/favorites`)
- `POST /` · `DELETE /{listing-id}` · `POST /toggle` — add, remove, or toggle a favorite.
- `GET /` — paginated favorites (`Page<FavoriteDto>`) of the authenticated user.
- `GET /check/{listing-id}` — boolean check. Listing responses already carry `FavoriteStatsDto`.
