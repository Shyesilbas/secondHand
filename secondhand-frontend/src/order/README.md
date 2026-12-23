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
| `/profile/orders` | `MyOrdersPage` | Protected |
| `/profile/i-sold/:orderId/shipment` | `OrderShipmentPage` (seller) | Protected |
| `/profile/orders/:orderId/shipment` | `OrderShipmentPage` (buyer) | Protected |

## 2. React Query Keys

Keys come from `src/common/constants/queryKeys.js`; the hook files are the source of truth for arguments.

| Query key | Defined in |
|---|---|
| `QUERY_KEYS.escrow.pending(user?.id)` | `useOrderFlow.js` |
| `QUERY_KEYS.orders.byNumber(navOrderNumber)` | `OrderSuccessPage.jsx` |
| `QUERY_KEYS.orders.detail(navOrderId, false)` | `OrderSuccessPage.jsx` |
| `QUERY_KEYS.orders.detail(order.id, !isBuyer)` | `OrdersListLayout.jsx` |
| `QUERY_KEYS.orders.detail(orderId, isSellerView)` | `useOrderDetails.js` |
| `QUERY_KEYS.orders.itemReviews(ids)` | `useOrderItemReviews.js` |
| `QUERY_KEYS.orders.meetupQr(order.orderNumber)` | `MeetupHandoverSection.jsx` |
| `QUERY_KEYS.orders.my(user?.id, listParams)` | `useOrderFlow.js` |
| `QUERY_KEYS.orders.myStatusCounts(user?.id, deliveryMethod)` | `useOrderFlow.js` |
| `QUERY_KEYS.orders.shipment(scope, orderId)` | `OrderShipmentPage.jsx` |
| `QUERY_KEYS.sellerOrders.list(user?.id, listParams)` | `useOrderFlow.js` |
| `QUERY_KEYS.sellerOrders.statusCounts(user?.id, 'ALL')` | `useSellerToShipCount.js` |
| `QUERY_KEYS.sellerOrders.statusCounts(user?.id, deliveryMethod)` | `useOrderFlow.js` |

| Invalidated / updated key | By |
|---|---|
| `QUERY_KEYS.escrow.all` | `useOrderFlow.js` |
| `QUERY_KEYS.orders.all` | `useOrderFlow.js` |
| `QUERY_KEYS.payments.all` | `useOrderFlow.js` |
| `QUERY_KEYS.reviews.all` | `useOrderFlow.js` |
| `QUERY_KEYS.sellerOrders.all` | `useOrderFlow.js` |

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

### Labels
- Status texts and colors come from `utils/statusPresentation.js` (`getOrderStatusLabel`); reason texts from `CANCEL_REFUND_REASON_LABELS`. Never print a raw enum.

### Backend-Driven Actions and Deadlines
- Every button, form and countdown reads the order's backend fields: `allowedActions` via `hasOrderAction`, `shipDeadline`, `autoCompleteAt`, `meetupCodeExpiresAt` and seller `sellerTotal`. Never derive an action, deadline or amount from `status` or timestamps.
- Cancellation and refund are per `OrderItem`; `CancelRefundModal` lists only lines with `remainingQuantity > 0`.
- **Fees on order detail:** `OrderPaymentSummary` shows the shipping fee row (buyer view, included in the paid total) and, in the seller view, gross, commission, shipping deduction (`sellerShippingDeduction`) and net rows from `sellerGross`, `sellerCommission` and `sellerTotal`.
- **Live search:** `useOrderSearch` behaves like the header search: 300 ms debounce, from 2 characters, the `q` URL param is the source of truth; `orderService.getByOrderNumber` keeps only the exact number among the partial hits.
