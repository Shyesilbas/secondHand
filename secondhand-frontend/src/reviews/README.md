# Reviews UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`review`](../../../src/main/java/com/serhat/secondhand/review/README.md)
> - **Architecture Deep Dive:** [`docs/social-proof-and-urgency-metrics-architecture.md`](../../../docs/social-proof-and-urgency-metrics-architecture.md)

Star ratings and comments per order item.

## 1. Route Map & Entry Points

| Path | Page | Access |
|---|---|---|
| `/reviews/given/:userId` | `UserReviewsPage` | Protected |
| `/reviews/received/:userId` | `UserReviewsPage` | Protected |
| `/users/:userId/reviews` | `UserReviewsPage` | Protected |

| Embedded entry | Where |
|---|---|
| `ReviewModal` | Opened by `ReviewButton` on completed order items. |
| `ListingReviewsSection` | Listing detail page. |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.reviews.received(userId, currentSize)` | `useReviews.js` |
| `QUERY_KEYS.reviews.receivedPaged(userId, page, size)` | `useReviews.js` |
| `QUERY_KEYS.reviews.stats(userId)` | `useReviews.js` |
| `QUERY_KEYS.reviews.written(userId, pageSize)` | `useReviews.js` |

## 3. Module Rules
- **`StarIcon`** is the only star drawing; use `InteractiveStarRating` for input and `RatingStarsDisplay` for display.
- **`ReviewButton`** fetches nothing; the order item passes `existingReview`.
- **`ReviewStats`** shows backend stats for received reviews; for given reviews `UserReviewsPage` computes them from the loaded list.
- **Limits (`REVIEW_LIMITS`):** rating 1 to 5, comment up to `MAX_COMMENT_LENGTH`. Eligibility is decided by the backend from `orderItemId`.
