# Pricing Domain

Price calculation and the public fee table. A stateless service (`PricingService` + pure `PriceCalculationEngine`) that resolves accepted offer overrides, selects the best seller campaign per line item, validates platform coupons, and apportions discounts across sellers.

> [!NOTE]
> **Related Documentation & Runbooks:**
> - **Architecture Deep Dive:** [`docs/pricing-coupon-and-campaign-architecture.md`](/docs/pricing-coupon-and-campaign-architecture.md) (order of operations, proportional multi-seller formula, rounding adjustment)
> - **Architecture Deep Dive:** [`docs/checkout-pipeline-and-distributed-transaction-flow.md`](/docs/checkout-pipeline-and-distributed-transaction-flow.md)
> - **Frontend Module:** [`secondhand-frontend/src/cart/README.md`](/secondhand-frontend/src/cart/README.md)
> - **Key Entry Points:** [`PricingService`](application/PricingService.java) · [`PricingService`](application/PricingService.java) · [`PriceCalculationEngine`](engine/PriceCalculationEngine.java) · [`OfferPriceHandler`](handler/OfferPriceHandler.java) · [`PricingMapper`](mapper/PricingMapper.java) · [`FeeScheduleService`](application/FeeScheduleService.java) · [`CommissionAnnouncementService`](application/CommissionAnnouncementService.java)

## Business Rules & Invariants
- **Single Pure Engine:** All price math runs in `PriceCalculationEngine` (no I/O, scaled to 2 decimals with `RoundingMode.HALF_UP` via `PricingUtil.scale`). Per-line `PricedCartItemDto.campaignDiscount` is computed here once; `order` copies it, never recomputes it. Bundle hints (`PricingResultDto.bundleCampaigns`, `BundleCampaignProgressDto`) use the same qualifying quantities that gate the bundle price; the frontend renders them and never recomputes prices.
- **Deterministic Order of Operations:**
  1. **Offer Override (`OfferPriceHandler`):** If an accepted offer is supplied, its negotiated quantity and total price apply only to that listing's line (`isOfferLine`), and that line is immune to seller campaigns.
  2. **Best Single Seller Campaign:** For each remaining eligible line, batch-loaded seller campaigns (`loadActiveCampaignsForSellers`) are evaluated (`minQuantity`, `CampaignDiscountKind.PERCENT` vs `FIXED`), selecting the single campaign yielding the highest savings (no campaign stacking).
  3. **Platform Coupon on Post-Campaign Subtotal:** Coupon eligibility and `minSubtotal` are checked against `subtotalAfterCampaigns`. Discounts are allocated across sellers proportionally to each seller's share of `subtotalAfterCampaigns` (penny rounding discrepancy adjusted on the largest seller order).
- **Vertical Exclusion (`DiscountEligibility`):** single home of the verticals that never receive seller campaigns or platform coupons; validators, listing enrichment, the engine and the enum endpoint (`discountable`) read it.
- **Preview vs. Checkout Split (`PricingService`):**
  - `priceCart` (cart preview): silently drops an invalid/ineligible coupon and returns the post-campaign price.
  - `priceCartForCheckout` (checkout & payment verification): fails fast with `Result.error(CouponErrorCodes...)` if a provided coupon cannot be applied.
- **Non-Negative Floor:** Line totals, seller subtotals, and `payableTotal` are clamped to `>= 0.00` (`PricingResultDto`).
- **Fee table (`FeeScheduleService`):** builds `FeeScheduleDto` (listing fee, commission bands, shipping, `freeShippingThreshold`, showcase) from the fee configs; it holds no amount of its own.
- **Commission mail (`CommissionAnnouncementService`):** queues the one-time `PLATFORM_ANNOUNCEMENT` mail to active users and skips the ones already mailed.

## API
- `GET /api/v1/fees` (`FeeController`, `@PublicEndpoint`) — public platform fee table.
- `POST /api/v1/admin/announcements/commission` (`CommissionAnnouncementAdminController`, `ROLE_ADMIN`) — announce a commission change.
