# Order Domain

Manages the post-checkout order lifecycle for cargo (`DeliveryMethod.CARGO`) and meetup (`DeliveryMethod.SAFE_MEETUP`) orders: policy-governed transitions, item-level compensation, scheduled completion/cancellation and outbox events.

> [!NOTE]
> **Related Documentation & Runbooks:**
> - **Architecture Deep Dive:** [`docs/order-lifecycle-and-compensation-management.md`](/docs/order-lifecycle-and-compensation-management.md) (state machine diagram, cargo & compensation flows)
> - **Architecture Deep Dive:** [`docs/safe-meetup-delivery-and-verification.md`](/docs/safe-meetup-delivery-and-verification.md) (OTP/QR handshake & brute-force lock)
> - **Architecture Deep Dive:** [`docs/checkout-pipeline-and-distributed-transaction-flow.md`](/docs/checkout-pipeline-and-distributed-transaction-flow.md)
> - **Frontend Module:** [`secondhand-frontend/src/order/README.md`](/secondhand-frontend/src/order/README.md)
> - **Key Entry Points:** [`OrderCreationService`](application/OrderCreationService.java) · [`OrderCompletionService`](application/OrderCompletionService.java) · [`OrderCancellationService`](application/OrderCancellationService.java) · [`OrderRefundService`](application/OrderRefundService.java) · [`OrderItemCompensationPlanner`](application/OrderItemCompensationPlanner.java) · [`OrderCompletionScheduler`](application/OrderCompletionScheduler.java) · [`OrderQueryService`](application/OrderQueryService.java)

## Business Rules & Invariants
- **Time Windows (`OrderBusinessConstants`):**
  - `STATUS_UPDATE_INTERVAL_MINUTES` (5m, halved for premium buyers): `CONFIRMED` -> `PROCESSING` and `SHIPPED` -> `DELIVERED` automatic transitions; also the scheduler period.
  - `SHIP_DEADLINE_HOURS` (72h): unshipped cargo orders are auto-cancelled by `OrderCompletionScheduler`.
  - `AUTO_COMPLETION_HOURS` (cargo after `DELIVERED`) / `MEETUP_AUTO_COMPLETION_HOURS` (meetup after `HANDOVER_CONFIRMED`): `OrderCompletionScheduler` calls `EscrowService.release`, then completes the order.
  - `REFUND_WINDOW_HOURS` (48h): buyer refund window after `DELIVERED`, strictly before escrow release.
  - `MEETUP_STALE_DAYS` (7d): a `MEETUP_PENDING` or `VERIFICATION_LOCKED` meetup order still waiting for the handover is cancelled through `OrderCancellationService.cancelStaleMeetupOrder` (cause `MEETUP_EXPIRED`): cancel records, stock restore, escrow refund and outbox event, like the other system cancellations.
- **Scheduler:** `OrderCompletionScheduler` runs under ShedLock (`orderCompletionScheduler`), loads at most `BATCH_SIZE` (200) ids per step and handles each order in its own transaction.
- **Shipping:** seller-only, single-seller orders in `OrderStatus.SHIPPABLE_STATUSES` (`CONFIRMED`, `PROCESSING`); a `CONFIRMED` order is moved to `PROCESSING` first (`OrderShippingServiceImpl`).
- **Shipping fee:** `Order.shippingFee` (flat `app.platform.shipping.fee`, zero for SAFE_MEETUP) is charged to the buyer per seller order as a separate `SHIPPING_FEE` payment to the system account; `totalAmount` stays goods-only. It is refunded once, only when every item is cancelled (`shippingFeeRefunded`, `EscrowService.refundShippingFee`); post-delivery refunds never return it. Seller view nulls it and adds `sellerGross` / `sellerCommission` (`OrderQueryService.applySellerEarnings`).
- **Free shipping (`OrderCreationService.applyShipping`):** a cargo order whose goods total after coupon is at or above `app.platform.shipping.free-threshold` (`FREE_SHIPPING_THRESHOLD`, default 1000, zero disables) gets `shippingFee` 0 and `sellerShippingCharge` equal to the flat fee; both are fixed at order time and never recomputed. The buyer view hides `sellerShippingCharge`; the seller view adds `sellerShippingDeduction`.
- **Banned seller (`BannedSellerOrderCancellationListener`):** after a `UserBannedEvent` commits, unshipped cargo orders whose every item belongs to that seller are cancelled and refunded (`OrderCancellationService.cancelForRestrictedSeller`, one transaction per order, cause `SELLER_RESTRICTED`). `OrderCompletionScheduler` re-sweeps such orders (`OrderRepository.findIdsOfRestrictedSellerOrders`: a `BLOCKED` seller or a running sanction whose source is in `SanctionSource.CANCELS_OPEN_SALES`) in case the async listener was interrupted. An admin action restriction (for example chat only) never cancels sales. Mixed-seller and meetup orders keep their normal deadline paths.
- **Safe Meetup Handshake:** `MEETUP_PENDING` orders verify via 6-digit SHA-256 OTP or QR (valid `MEETUP_CODE_TTL_MINUTES`) (`verifyMeetup` -> `HANDOVER_CONFIRMED`); 3 failed attempts trigger a 15-minute `VERIFICATION_LOCKED` cooldown, lifted on the first attempt after it expires or when the buyer regenerates the code.
- **Failed checkout payment:** no `CANCELLED` order is persisted; `CheckoutOrchestrator.rollbackCheckout` rolls the whole checkout back.
- **Synchronous Itemized Compensation (`OrderItemCompensationPlanner` & `OrderCompensationPersistenceService`):**
  - **Cancel (`OrderCancellationPolicy`):** Allowed in `OrderStatus.CANCELLABLE_STATUSES` (`PENDING`, `CONFIRMED`, `MEETUP_PENDING`, `VERIFICATION_LOCKED`). Writes `order_item_cancels`, refunds escrow to buyer, restores Redis/DB stock, and enqueues `order.cancelled.v1`.
  - **Refund (`OrderRefundPolicy`):** Allowed in `DELIVERED` within `REFUND_WINDOW_HOURS`. Writes `order_item_refunds`, calls `EscrowService.refund`, and enqueues `order.refunded.v1`.
- **Campaign Attribution (`OrderCreationService`):** Each `OrderItem` snapshots `campaignId`, `campaignName`, `originalUnitPrice` and line `campaignDiscount` from the checkout pricing, so a later campaign rename or delete never changes order history. No campaign means `campaignId = null` and discount zero; older rows keep these null (not recorded).
- **Viewer state (`OrderViewPolicy`):** reads add `allowedActions` and deadlines from endpoint policies; seller views add escrow-based `sellerTotal` and drop order-level money.
- **Change rule:** State rules live in the `Order` entity and `policy` classes, never in services or the frontend; update `OrderViewPolicy` with them. No event is emitted when a policy rejects the transition.
- **Coupon Share per Item (`OrderItem.couponDiscount`):** `OrderCreationService` stores the platform coupon's share of each line (`order_items.coupon_discount`, V61). `unitPrice`/`totalPrice` stay net of it; `EscrowService.hold` turns it into the seller subsidy. `OrderEmailListener.sendSellerEmail` shows a coupon breakdown in the seller sale mail (`sale-notification.html`): listing price (`originalUnitPrice` x quantity), buyer paid (`totalPrice`), seller receives (paid + coupon share); mails without a coupon keep the single sale amount.
- **Change rule:** Cancellation/refund is planned per item (`OrderItemCompensationPlanner`) in `OrderCancellationService` / `OrderRefundService`; `order` decides, `payment` moves the money.
- **List search:** the `orderNumber` list param is a partial search (`OrderListFilter.searchPattern()`, `SearchText`): buyers match order no, item title or seller name; sellers match order no, buyer name or their own item title. Turkish letters fold, LIKE wildcards are escaped.

## Redis, Outbox & Kafka
- Outbox table `order_outbox_events`, polled by `OrderOutboxWorker` -> topics `order.cancelled.v1` (`OrderCancelledKafkaEvent`) and `order.refunded.v1` (`OrderRefundedKafkaEvent`). Each event is processed in its own transaction; an unknown event type fails instead of being marked `PROCESSED`. Compensation itself runs synchronously in the business transaction.

## API (`OrderController`, `/api/v1/orders`)
- **Buyer:** `POST /checkout` · `GET /` (paginated) · `GET /status-counts` · `GET /{id}` · `PUT /{id}/cancel` · `POST /{id}/refund` · `PUT /{id}/complete` · `PUT /{id}/address` · `PUT /{id}/notes` · `PUT /{id}/name` · `GET /pending-completion` · `GET /items/{order-item-id}/review`.
- **Seller:** `GET /seller` · `GET /seller/status-counts` · `GET /seller/{id}` · `GET /seller/pending-escrow-amount` · `PUT /{id}/ship` (`OrderShipRequest`).
- **Meetup:** `POST /{orderNumber}/verify-meetup` · `POST /{orderNumber}/confirm-handover-completion` · `POST /{orderNumber}/regenerate-meetup-code` · `GET /{orderNumber}/qr-code` (PNG, buyer only).
