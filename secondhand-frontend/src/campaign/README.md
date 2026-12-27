# Campaign UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`campaign`](../../../src/main/java/com/serhat/secondhand/campaign/README.md)
> - **Architecture Deep Dive:** [`docs/pricing-coupon-and-campaign-architecture.md`](../../../docs/pricing-coupon-and-campaign-architecture.md)

## 1. Executive Summary & Route Map

| Path | Page | Access |
|---|---|---|
| `/selling/campaigns` | `SellerCampaignsPage` | Protected |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.campaigns.my(page, PAGE_SIZE)` | `MyCouponsPage.jsx` |
| `QUERY_KEYS.listings.campaignCandidates` | `CreateCampaignModal.jsx` |
| `QUERY_KEYS.listings.campaignPicked(pickedIds)` | `MyCouponsPage.jsx` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.campaigns.all` | `campaignQueries.js` |
| `QUERY_KEYS.listings.all` | `campaignQueries.js` |
| `QUERY_KEYS.listings.details` | `campaignQueries.js` |
| `QUERY_KEYS.showcases.all` | `campaignQueries.js` |

## 3. Module Rules

- **Scope (`CreateCampaignModal`):** all listings, selected listing types, or selected listings. Only types the backend marks as discountable are offered (`discountableListingTypes` from `useEnums`).
- **Save:** `useSaveCampaign` creates or updates and then refreshes the campaigns, listings and showcases (`campaignQueries.js`).
- **Limits are backend rules:** the value must be above 0, a percentage at most 100, and the end date after the start date (`CampaignValidator`). The form has no limits of its own; errors are shown from the response.
- **List (`CampaignCard`):** one row per campaign; the status comes from `getCampaignStatus`, and the minimum quantity shows only for bundles.
- **Shared cache:** the modal reads the user's listings under its own key, so it does not mix with the paged `/my-listings` cache.
