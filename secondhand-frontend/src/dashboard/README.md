# Dashboard & Analytics UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`dashboard`](../../../src/main/java/com/serhat/secondhand/dashboard/README.md)
> - **Architecture Deep Dive:** [`docs/multi-tier-redis-caching-and-invalidation.md`](../../../docs/multi-tier-redis-caching-and-invalidation.md)

Seller and buyer analytics with Chart.js charts.

## 1. Route Map

| Path | Page | Access |
|---|---|---|
| `/dashboard/buyer` | `BuyerDashboardPage` | Protected |
| `/dashboard/seller` | `SellerDashboardPage` | Protected |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.dashboard.buyer(user?.id, toKeyDate(startDate), toKeyDate(endDate))` | `useDashboard.js` |
| `QUERY_KEYS.dashboard.seller(user?.id, toKeyDate(startDate), toKeyDate(endDate))` | `useDashboard.js` |

## 3. Module Rules
- **Data:** `useDashboard` loads both dashboards; the numbers are computed on the backend and only formatted here.
- **Range:** `TimeRangeSelector` offers 7, 30, 90, 180 and 365 days or two dates, sent as `startDate` / `endDate`; both are part of the query key.
- **Layout (`DashboardUi`):** `MetricOverview` puts one `LeadMetric` on the white panel and the other figures in `MetricRow`s; everything below is a boxless `DashboardSection`.
- **Charts:** `chart.js` is its own chunk and loads only with these pages.
