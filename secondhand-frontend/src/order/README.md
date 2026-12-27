# Order UI Module

> [!NOTE]
> **Backend Counterpart & Architecture Deep Dive:**
> - **Backend Module:** [`order`](../../../src/main/java/com/serhat/secondhand/order/README.md)
> - **Architecture Deep Dive:** [`docs/order-lifecycle-and-compensation-management.md`](../../../docs/order-lifecycle-and-compensation-management.md)
> - **Architecture Deep Dive:** [`docs/safe-meetup-delivery-and-verification.md`](../../../docs/safe-meetup-delivery-and-verification.md)

## 1. Executive Summary & Route Map

| Path | Page | Access |
|---|---|---|
| `/orders/success` | `OrderSuccessPage` | Protected |
| `/profile/i-sold` | `ISoldPage` | Protected |
| `/profile/i-sold/:orderId` | `OrderDetailPage` (seller) | Protected |
| `/profile/orders` | `MyOrdersPage` (`?orderId=`, the older link to one order, redirects to its page) | Protected |
| `/profile/orders/:orderId` | `OrderDetailPage` (buyer) | Protected |
| `/profile/i-sold/:orderId/shipment` | `OrderShipmentPage` (seller) | Protected |
| `/profile/orders/:orderId/shipment` | `OrderShipmentPage` (buyer) | Protected |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.escrow.pending(user?.id)` | `useOrderFlow.js` |
| `QUERY_KEYS.orders.byNumber(navOrderNumber)` | `OrderSuccessPage.jsx` |
| `QUERY_KEYS.orders.detail(navOrderId, false)` | `OrderSuccessPage.jsx` |
| `QUERY_KEYS.orders.detail(String(order.id), !isBuyer)` | `OrderRow.jsx` (prefetch on hover) |
| `QUERY_KEYS.orders.detail(orderId, isSellerView)` | `useOrderDetails.js` |
| `QUERY_KEYS.orders.itemReviews(ids)` | `useOrderItemReviews.js` |
| `QUERY_KEYS.orders.meetupQr(order.orderNumber)` | `MeetupHandoverSection.jsx` |
| `QUERY_KEYS.orders.my(user?.id, listParams)` | `useOrderFlow.js`, `usePendingOrders.js` |
| `QUERY_KEYS.orders.myStatusCounts(user?.id, deliveryMethod)` | `useOrderFlow.js` |
| `QUERY_KEYS.orders.shipment(scope, orderId)` | `OrderShipmentPage.jsx` |
| `QUERY_KEYS.sellerOrders.list(user?.id, listParams)` | `useOrderFlow.js`, `usePendingOrders.js` |
| `QUERY_KEYS.sellerOrders.statusCounts(user?.id, 'ALL')` | `useSellerToShipCount.js` |
| `QUERY_KEYS.sellerOrders.statusCounts(user?.id, deliveryMethod)` | `useOrderFlow.js` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.escrow.all`, `ewallet.all`, `orders.all`, `payments.all`, `sellerOrders.all` | `useOrderRefresh.js` (after every order change and after checkout) |
| `QUERY_KEYS.reviews.all` | `useOrderFlow.js`, `OrderDetailPage.jsx` (after a review) |

## 3. Business Invariants & Handover Rules

### Cargo Shipping vs. Safe Meetup Delivery
- **`CARGO` Delivery:**
  - Seller submits `ShipOrderForm` choosing a supported carrier (`providerName`).
  - Backend returns a tracking code; status becomes `SHIPPED`.
  - The backend marks the order `DELIVERED` on a timer (no carrier callback); the buyer confirms it, or it auto-completes 72 hours after delivery (`autoCompleteAt`).
- **`SAFE_MEETUP` Handover:**
  - Buyer receives a 6-digit OTP code and QR code.
  - At the physical meetup, the seller inputs the code into `MeetupHandoverSection` or scans the QR.
  - If code matches, backend updates status to `HANDOVER_CONFIRMED`.

### List and Detail Pages
- `OrdersListLayout` serves both sides: `PendingOrderBand` with the most urgent order that waits for the viewer (first page, no filter), status pills with counts, search, then boxless `OrderRow`s with one next step each.
- `utils/nextStep.js` is the only place that turns `allowedActions` into that next step; the band, the rows, the detail page and the account hub tasks all read it. `usePendingOrders` asks sellers' orders oldest first, because the oldest runs out of shipping time first.
- `OrderDetailPage`: `OrderStatusPanel` says where the order stands (`utils/orderHeadline.js`), shows the steps and holds the viewer's action (confirm, track, `ShipOrderForm`, `MeetupHandoverSection`). Items, the other party, addresses, note and payment summary follow without boxes.
- `useCompleteOrder` is the buyer's delivery confirmation for every screen, always behind the confirm dialog. A safe meetup is never completed through it but with `CONFIRM_HANDOVER` in `MeetupHandoverSection`.

### Labels
- Status texts and colors come from `utils/statusPresentation.js` (`getOrderStatusLabel`); reason texts from `CANCEL_REFUND_REASON_LABELS`. Never print a raw enum.

### Backend-Driven Actions and Deadlines
- Every button, form and countdown reads the order's backend fields: `allowedActions` via `hasOrderAction`, `shipDeadline`, `refundDeadline`, `autoCompleteAt`, `meetupCodeExpiresAt` and seller `sellerTotal`. Never derive an action, deadline or amount from `status` or timestamps.
- While a refund is allowed, the delivery confirmation (list band and detail page) says until when (`getRefundNote`). The band's refund button opens `OrderDetailPage` with the form (`state.openRefund`).
- Cancellation and refund are per `OrderItem`; `CancelRefundModal` lists only lines with `remainingQuantity > 0`.
- **Fees on order detail:** `OrderPaymentSummary` shows the shipping fee row (buyer view, included in the paid total) and, in the seller view, gross, commission, shipping deduction (`sellerShippingDeduction`) and net rows from `sellerGross`, `sellerCommission` and `sellerTotal`.
- **Live search:** `useOrderSearch` behaves like the header search: 300 ms debounce, from 2 characters, the `q` URL param is the source of truth; `orderService.getByOrderNumber` keeps only the exact number among the partial hits.
