# Cart & Checkout UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`cart`](../../../src/main/java/com/serhat/secondhand/cart/README.md)
> - **Architecture Deep Dive:** [`docs/stock-reservation-and-reconciliation.md`](../../../docs/stock-reservation-and-reconciliation.md)
> - **Architecture Deep Dive:** [`docs/checkout-pipeline-and-distributed-transaction-flow.md`](../../../docs/checkout-pipeline-and-distributed-transaction-flow.md)

## 1. Executive Summary & Route Map

| Path | Page | Access |
|---|---|---|
| `/cart` | `ShoppingCartPage` | Protected |
| `/checkout` | `CheckoutPage` | Protected |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.cart.checkoutPreview(cartKey, appliedCouponCode, offerId)` | `CheckoutPage.jsx` |
| `QUERY_KEYS.cart.items(user?.id)` | `useCart.js` |
| `QUERY_KEYS.cart.pricing(cartKey, appliedCouponCode)` | `ShoppingCartPage.jsx` |
| `QUERY_KEYS.coupons.active` | `ActiveCouponsModal.jsx` |
| `QUERY_KEYS.listings.socialProof(listingId)` | `useActiveReservationCount.js` |
| `QUERY_KEYS.offers.checkoutContext(offerId)` | `CheckoutPage.jsx` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.cart.itemLists` | `useCart.js` |
| `QUERY_KEYS.offers.all` | `useCheckout.js` (offer checkout); orders, payments and wallet through `useOrderRefresh` |

## 3. Form & Business Invariants

### Backend-Owned Prices
- Cart and checkout show only amounts from the pricing preview (`couponService.preview`): per line from `items[]` (matched by `listingId` via `indexPricedLines`), totals from the result, bundle hints from `bundleCampaigns[]`. No price arithmetic in the UI; amounts show a `Skeleton` while the preview loads.
- `getPricedTotal` returns null until the preview loads; checkout payment stays disabled on null.
- The cart query uses `keepPreviousData`: while repricing, prices stay dimmed, a line priced for another quantity shows a `Skeleton`, coupon checks wait for real data and checkout is disabled.

### Pages
- `ShoppingCartPage` lists the items without boxes; `OrderSummary` is the one bordered panel, with the total first and the coupon field behind a link. `CartFavoritesSection` shows the user's favorites that are not in the cart yet, under a filled and an empty cart.
- `CheckoutPage` replaces the store header (`MainLayout`, `hideHeader`) with its own bar: link back to the cart, the three steps and `ReservationNotice`.

### 15-Minute Stock Reservation Synchronization
- When entering `/checkout`, the backend reserves physical stock in Redis for 900 seconds (`reserve_stock_with_ttl.lua`).
- `useCheckoutReservation` owns the hold: it keeps the expiry time in state and in `sessionStorage` (`STORAGE_KEYS.CHECKOUT_EXPIRY`) and compares it with the clock, so a refresh or a throttled background tab shows the true remaining time. Until the backend answers there is no countdown, never an assumed duration.
- `ReservationNotice` says in words what the countdown means and, in the last three minutes, what happens when it ends. A checkout with only an accepted offer shows none: the offer holds that stock itself.
- At zero the page shows a warning with a "reserve again" action. Paying is not blocked, because checkout reserves the stock itself and refuses the order when it cannot. The buyer can take an ended hold again unless another buyer asked for the units first; `INVENTORY_INSUFFICIENT_STOCK` has its own message for that. The cart itself holds no reservation, so its rows carry no timer.

### Multi-Seller Split Order Recipient
- Backend `/api/v1/checkout` automatically splits cart items by seller into separate orders.
- `useCheckout.navigateToOrderSuccess` receives `{ orders: [...], totalAmount }` and forwards the array to `OrderSuccessPage`.

### Spending Warning and Shipping
- In step 2 (payment), before the code is sent, `CheckoutPaymentStep` calls `ewalletService.checkSpendingWarning`; above the user's own limit it shows an inline warning with a continue button. It never blocks the payment.
- **Shipping line:** the cart summary shows the same cargo estimate (`countShippingOrders` in `utils/shipping.js`, "Ücretsiz" when every seller order is above the threshold) with a one-line free-shipping note; `CheckoutPage` computes the flat shipping fee client-side as `useFeeSchedule` fee times the number of seller orders below `freeShippingThreshold` (goods total after coupon from `pricing.items`) with CARGO delivery, and `useCheckout.calculateTotal` adds it to the total (`CheckoutOrderSummary`). The backend charges the same fee per seller order.
