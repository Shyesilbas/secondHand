# Home & Marketing UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`showcase`](../../../src/main/java/com/serhat/secondhand/showcase/README.md)
> - **Architecture Deep Dive:** [`docs/social-proof-and-urgency-metrics-architecture.md`](../../../docs/social-proof-and-urgency-metrics-architecture.md)

Landing page and the about page.

## 1. Route Map

| Path | Page | Access |
|---|---|---|
| `/` | `HomePage` | Public |
| `/about` | `AboutPage` | Public |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.listings.bestSellers(HOME_GRID_SIZE, user?.id)` | `BestSellersSection.jsx` |
| `QUERY_KEYS.users.greatSellers(LIMIT)` | `GreatSellersSection.jsx` |

## 3. Module Rules
- **Loading:** `HomePage` is the only page in the first bundle; `AboutPage` is lazy like every other page. `BestSellersSection` loads as its own chunk behind the same skeleton it shows while fetching.
- **`HomePage` order:** `HeroSection`, `FeaturedStrip`, `RecentlyViewedSection`, `BestSellersSection` (`GET /api/v1/listings/best-sellers`). Search lives in the header.
- **Hero:** guests see the value proposition and two buttons; signed-in users get only a screen-reader `h1`.
- **Featured strip:** the only place on the page for active showcases (`HOME_SHOWCASE_QUERY`), hidden when there are none; "see all" opens `/showcases`. `useAutoCarousel` moves it one card at a time and wraps at the end. It waits on hover, keyboard focus, a recent swipe or arrow press and in a hidden tab, has a pause button, and does not start with reduced motion.
- **`AboutPage`** holds the platform stats, escrow and safety explanation (`TrustExperienceSection`) and great sellers (`GreatSellersSection`).
