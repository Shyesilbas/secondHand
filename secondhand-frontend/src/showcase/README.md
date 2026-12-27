# Showcase UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`showcase`](../../../src/main/java/com/serhat/secondhand/showcase/README.md)
> - **Architecture Deep Dive:** [`docs/social-proof-and-urgency-metrics-architecture.md`](../../../docs/social-proof-and-urgency-metrics-architecture.md)

## 1. Route Map & Entry Points

| Path | Page | Access |
|---|---|---|
| `/showcases` | `ShowcasesPage` (every active showcase, page number in the URL) | Public |
| `/my-showcases` | `MyShowcasesPage` | Protected |

| Embedded entry | Where |
|---|---|
| `ShowcaseModal` | Buys or extends a showcase from the listing pages: days, backend quotes (`useShowcaseQuotes`, `/api/v1/showcases/quotes`), plan slot limit, code, payment. State and requests live in `useShowcasePurchase`, each step in `components/purchase/`. |
| `MyShowcasesPanel` | Running showcases with end date, extend and cancel; on `MyShowcasesPage` and `AccountHubPage`. |

`maxDays` and daily costs come from `showcasePricingConfig` in `/api/v1/enums/all`.

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.showcases.active(page, size)` | `queries.js` |
| `QUERY_KEYS.showcases.mine(userId)` | `useMyShowcases.js` |
| `QUERY_KEYS.showcases.quotes(sorted)` | `queries.js` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.ewallet.all`, `listings.all`, `payments.all` | `useShowcasePurchase.js` |
| `QUERY_KEYS.showcases.all` | `useShowcasePurchase.js`, `useMyShowcases.js`, `useShowcase.js` |

## 3. Pricing & Invariants

1. **No client-side math:** subtotal, tax, total, remaining balance and shortfall come from `ShowcaseQuoteDto`; the OTP request sends only `listingId` and `days`.
2. **Wallet Balance Prerequisite:** If the quote's `sufficientBalance` is false, the purchase button transforms into a "Top Up eWallet" redirect.
3. **Cancellation Policy:** Cancelling a showcase early removes it from public feeds but does not issue an automated refund.
