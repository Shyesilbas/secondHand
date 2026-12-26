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
- **Loading:** `HomePage` is the only page in the first bundle; `AboutPage` is lazy like every other page. `ShowcaseSection` and `BestSellersSection` load as their own chunks behind the same skeleton they show while fetching.
- **`HomePage` order:** `HeroSection`, `RecentlyViewedSection`, `ShowcaseSection`, `BestSellersSection` (`GET /api/v1/listings/best-sellers`). Search lives in the header.
- **Hero:** the newest active showcase leads the page. Signed-in users see that listing; guests see the value proposition next to its photo. Without a showcase guests keep the text and signed-in users get a screen-reader `h1`. `HeroSection` and `ShowcaseSection` share one request (`HOME_SHOWCASE_QUERY`), and the section leaves out the listing the hero shows.
- **`AboutPage`** holds the platform stats, escrow and safety explanation (`TrustExperienceSection`) and great sellers (`GreatSellersSection`).
