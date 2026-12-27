# Campaign Domain

Manages seller-created promotional discounts (`campaigns`, `campaign_eligible_types`, `campaign_eligible_listings`), eligibility rules, batch pricing hydration, and scheduled expiration (`CampaignScheduler`).

> [!NOTE]
> **Related Documentation & Runbooks:**
> - **Architecture Deep Dive:** [`docs/pricing-coupon-and-campaign-architecture.md`](/docs/pricing-coupon-and-campaign-architecture.md) (seller campaign selection, precedence before coupons)
> - **Frontend Module:** [`secondhand-frontend/src/campaign/README.md`](/secondhand-frontend/src/campaign/README.md)
> - **Key Entry Points:** [`CampaignController`](api/CampaignController.java) · [`PublicCampaignController`](api/PublicCampaignController.java) · [`CampaignService`](application/CampaignService.java) · [`CampaignService`](application/CampaignService.java) · [`CampaignValidator`](validator/CampaignValidator.java) · [`ListingCampaignPricingUtil`](../listing/util/ListingCampaignPricingUtil.java)

## Business Rules & Invariants
- **Ownership & Vertical Exclusion (`CampaignValidator`):** Sellers may only attach listings they own (`assertOwnedBySeller`, `CampaignErrorCodes.CAMPAIGN_NOT_OWNED`). Non-discountable verticals come from `DiscountEligibility`.
- **Value & Time Bounds:** `CampaignDiscountKind.PERCENT` requires `0 < value <= 100`; `FIXED` requires `value > 0`; `startsAt` must precede `endsAt`.
- **Scope Hierarchy (`ListingCampaignPricingUtil.isApplicable`):**
  - If `eligibleListingIds` is non-empty, only those explicit listings qualify (`applyToFutureListings = true` never widens an explicit listing whitelist).
  - If `eligibleTypes` is non-empty, matching listings qualify (including future listings when `applyToFutureListings = true`).
  - Empty filters target all eligible listings of the seller.
- **Cartesian-Safe Batch Hydration:** `loadActiveCampaignsForSellers` initializes both scope collections with one fetch query each (`CampaignRepository.fetchEligibleTypes`, `fetchEligibleListingIds`), which avoids multi-collection SQL join multiplication. It never assigns new sets to the loaded campaigns: checkout calls it inside a write transaction, where a replaced collection is deleted and inserted again.
- **Soft Delete & Expiration:** Campaigns soft-delete via `@SQLDelete` (`deleted_at = now()`) and `@SQLRestriction("deleted_at IS NULL")`. `CampaignScheduler` bulk-deactivates expired rows (`campaignConfigProperties.schedulerDeactivateFixedDelayMs`).
- **Change rule:** New field or discount kind: update `CampaignDiscountKind`, `CampaignValidator`, `CampaignMapper` and, for list views, `CampaignListProjection`.
- **Change rule:** Expiry scheduler uses bulk `UPDATE`s, never per-row saves.

## Redis & Caching
- `create()`, `update()`, and `delete()` drop the seller's cached My Listings pages, which carry campaign prices (`@CacheEvict` on `SellerListingsCacheVersion.CACHE`, key `#userId`).

## API
- **Seller (`CampaignController`, `/api/v1/seller/campaigns`):** `POST /` (`CreateCampaignRequest`) · `PUT /{id}` · `DELETE /{id}` · `GET /` (paginated).
- **Public (`PublicCampaignController`, `/api/v1/campaigns`):** `GET /active?sellerIds=` — active campaigns for storefront badges; at most `PageRequests.MAX_PAGE_SIZE` seller ids (`TOO_MANY_SELLER_IDS`).
