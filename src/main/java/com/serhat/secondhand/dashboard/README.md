# Dashboard Domain

Provides read-only seller and buyer analytics (`SellerDashboardDto`, `BuyerDashboardDto`) using hexagonal outbound ports, combined aggregate queries, and date-bounded Redis caching.

> [!NOTE]
> **Related Documentation & Runbooks:**
> - **Architecture Deep Dive:** [`docs/multi-tier-redis-caching-and-invalidation.md`](/docs/multi-tier-redis-caching-and-invalidation.md)
> - **Frontend Module:** [`secondhand-frontend/src/dashboard/README.md`](/secondhand-frontend/src/dashboard/README.md)
> - **Key Entry Points:** [`DashboardController`](api/DashboardController.java) · [`SellerDashboardService`](application/SellerDashboardService.java) · [`BuyerDashboardService`](application/BuyerDashboardService.java) · [`DashboardMapper`](mapper/DashboardMapper.java) · [`DateRangeHelper`](util/DateRangeHelper.java)

## Business Rules & Invariants
- **Hexagonal Outbound Port Decoupling:** the two dashboard services never query external repositories directly; they aggregate metrics through outbound ports (`SalesStatisticsPort` -> `order`, `ListingStatisticsPort` & `ListingViewStatisticsPort` -> `listing`, `FavoriteStatisticsPort` -> `favorite`, `OfferStatisticsPort` -> `offer`, `ReviewStatisticsPort` -> `review`).
- **One Connection per Request:** each dashboard runs its queries one after the other in a single read-only transaction. Never fan them out over an executor: every parallel query takes its own pooled connection, and about 25 dashboards at once emptied the pool for the whole application.
- **Combined Queries:** `getDailyRevenue` returns the current and the previous period per day (revenue, growth and trend), `summarizeBuyerOrdersByStatus` does the same per order status, and the two category queries return amount and order count together. Amounts count only orders with `COMPLETED` payment that are not `CANCELLED` or `REFUNDED`; order counts include every state. The previous period (`DashboardPeriods`) has the same length and ends at `startDate`, so an order placed exactly then counts in both.
- **Bounded Date Ranges & Read-Only Guarantee (`DateRangeHelper`):** Omitted `endDate` defaults to `now()` and `startDate` to 30 days prior, preventing unbounded scans. Dashboard endpoints never mutate state.
- **Favorites on Campaign (`BuyerDashboardDto.priceDropAlerts`):** Only active favorites that a running campaign discounts, priced by `ListingCampaignPricingUtil` like the listing itself (`FavoriteStatisticsPort.findFavoritesOnCampaign`), at most `MAX_PRICE_DROP_ALERTS`. Without a campaign the list is empty; never fill it with placeholder discounts.

## Redis & Caching
- Spring caches (`CacheConfig`): `dashboard:seller` (`#sellerId + ':' + #startDate.toLocalDate() + ':' + #endDate.toLocalDate()`) and `dashboard:buyer` (`#buyerId + ':' + #startDate.toLocalDate() + ':' + #endDate.toLocalDate()`).

## API (`DashboardController`, `/api/v1/dashboards`)
- `GET /seller?startDate=&endDate=` — seller revenue, period growth, listing/view/favorite/offer funnel, and review analytics (`SellerDashboardDto`).
- `GET /buyer?startDate=&endDate=` — buyer active deliveries, pending offers, and favorites currently on campaign (`BuyerDashboardDto`).
