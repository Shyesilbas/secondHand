# Review Domain

Manages post-delivery buyer ratings (1-5 stars) and text feedback (`reviews` table, unique on `order_item_id`), SQL aggregate rating projections, and seller reputation badge re-evaluation (`SellerEligibilityRecheckEvent`).

> [!NOTE]
> **Related Documentation & Runbooks:**
> - **Architecture Deep Dive:** [`docs/social-proof-and-urgency-metrics-architecture.md`](/docs/social-proof-and-urgency-metrics-architecture.md)
> - **Frontend Module:** [`secondhand-frontend/src/reviews/README.md`](/secondhand-frontend/src/reviews/README.md)
> - **Key Entry Points:** [`ReviewController`](api/ReviewController.java) · [`ReviewService`](application/ReviewService.java) · [`ReviewService`](application/ReviewService.java) · [`ReviewValidator`](validator/ReviewValidator.java) · [`ReviewMapper`](mapper/ReviewMapper.java)

## Business Rules & Invariants
- **Verified Delivery & Buyer Ownership (`ReviewValidator`, `ReviewErrorCodes`):**
  - The target `OrderItem` must exist (`ORDER_ITEM_NOT_FOUND`) and belong to a fulfilled order (`ShippingStatus.DELIVERED` for cargo, or `OrderStatus.HANDOVER_CONFIRMED` / `OrderStatus.COMPLETED` for Safe Meetup, `OrderReviewPolicy`, which also drives the `REVIEW` order action; otherwise `ORDER_NOT_DELIVERED`).
  - Only the order buyer (`order.user.id == reviewer.id`) may submit the review (`ORDER_ITEM_NOT_BELONG_TO_USER`).
  - `rating` must be between `0` and `5` inclusive (`@Min`/`@Max` on `CreateReviewRequest`, bean validation error).
- **Single Review per Order Item:** Enforced by `UNIQUE (reviewer_id, order_item_id)` (`uk_reviews_reviewer_order_item`); duplicate attempts roll back and throw `BusinessException(REVIEW_ALREADY_EXISTS)` (409).
- **Prestige & Notification Hooks:** Saving a review notifies the seller (`NotificationTemplateCatalog`), publishes `SellerEligibilityRecheckEvent` (consumed by `user` to re-evaluate the `isGreatSeller` badge), and uses SQL projections (`ReviewStatsProjection`, `ListingReviewStatsProjection`, `GreatSellerReviewMetrics`) for aggregate stats.
- **Change rule:** New stats fields: update `ReviewStatsProjection` / `ListingReviewStatsProjection` and the `ReviewRepository` aggregate queries together.

## Redis & Caching
- Review creation evicts Spring cache `user:stats:reviews` (`@CacheEvict(value = "user:stats:reviews", allEntries = true)`).
- **Change rule:** `getListingReviewStatsDto` returns `ListingReviewStatsMap`, never a plain `HashMap`: the cache serializer only restores UUID keys for the named subclass, so a plain map makes every lookup miss on a cache hit.

## API
- `POST /api/v1/reviews` (`ReviewController`) — create a review for a delivered order item (`ReviewDto`).
- `GET /api/v1/reviews?orderItemIds=` (`ReviewController`) — batch lookup reviews by order item IDs (max 100).
- **By user (`UserReviewController`, `/api/v1/users`):** `GET /me/reviews/received` · `GET /{user-id}/reviews/{received|written}` · `GET /{user-id}/review-stats`.
