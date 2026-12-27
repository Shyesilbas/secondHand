# Order Domain

Manages the post-checkout order lifecycle for cargo (`DeliveryMethod.CARGO`) and meetup (`DeliveryMethod.SAFE_MEETUP`) orders: policy-governed transitions, item-level compensation, scheduled completion/cancellation and outbox events.

> [!NOTE]
> **Related Documentation & Runbooks:**
> - **Architecture Deep Dive:** [`docs/order-lifecycle-and-compensation-management.md`](/docs/order-lifecycle-and-compensation-management.md) (state machine, cargo & compensation flows)
> - **Architecture Deep Dive:** [`docs/safe-meetup-delivery-and-verification.md`](/docs/safe-meetup-delivery-and-verification.md) (OTP/QR handshake & brute-force lock)
> - **Architecture Deep Dive:** [`docs/checkout-pipeline-and-distributed-transaction-flow.md`](/docs/checkout-pipeline-and-distributed-transaction-flow.md)
> - **Frontend Module:** [`secondhand-frontend/src/order/README.md`](/secondhand-frontend/src/order/README.md)
> - **Key Entry Points:** [`OrderCreationService`](application/OrderCreationService.java) · [`OrderCompletionService`](application/OrderCompletionService.java) · [`OrderMeetupService`](application/OrderMeetupService.java) · [`OrderCancellationService`](application/OrderCancellationService.java) · [`OrderRefundService`](application/OrderRefundService.java) · [`OrderItemCompensationPlanner`](application/OrderItemCompensationPlanner.java) · [`OrderCompletionScheduler`](application/OrderCompletionScheduler.java) · [`OrderQueryService`](application/OrderQueryService.java)

## Business Rules & Invariants
- **Time Windows (`OrderBusinessConstants`):**
  - `STATUS_UPDATE_INTERVAL_MINUTES` (5m, halved for premium buyers): automatic `CONFIRMED` -> `PROCESSING` and `SHIPPED` -> `DELIVERED` transitions; scheduler period.
  - `SHIP_DEADLINE_HOURS` (72h): unshipped cargo orders auto-cancel via `OrderCompletionScheduler`.
  - `AUTO_COMPLETION_HOURS` (cargo after `DELIVERED`) / `MEETUP_AUTO_COMPLETION_HOURS` (meetup after `HANDOVER_CONFIRMED`): `OrderCompletionScheduler` calls `EscrowService.release` and completes the order.
  - `REFUND_WINDOW_HOURS` (48h): buyer refund window after `DELIVERED`, strictly before escrow release.
  - `MEETUP_STALE_DAYS` (7d): `MEETUP_PENDING` / `VERIFICATION_LOCKED` orders awaiting handover cancel via `OrderCancellationService.cancelStaleMeetupOrder` (`MEETUP_EXPIRED`: cancel records, stock restore, escrow refund, outbox event).
- **Scheduler:** `OrderCompletionScheduler` runs under ShedLock (`orderCompletionScheduler`), processes at most `BATCH_SIZE` (200) ids per step, one transaction per order.
- **Rename & cache:** `updateOrderName` works in any status and evicts `order:completed`.
- **Shipping:** seller-only, single-seller orders in `OrderStatus.SHIPPABLE_STATUSES` (`CONFIRMED`, `PROCESSING`); `CONFIRMED` moves to `PROCESSING` first (`OrderShippingServiceImpl`).
- **Line allocation (`OrderAmountAllocator`):** splits paid total across lines by line total (last line/highest id takes rounding remainder). Payments, escrows and cancel/refund records all use it; never recompute line shares elsewhere.
- **Cancel/refund plan (`OrderItemCompensationPlanner`):** duplicate item ids count once; order becomes `CANCELLED` / `REFUNDED` only when `isFullyCompensated`. User and system cancellations share `OrderCancellationService`.
- **Shipping fee:** `Order.shippingFee` (flat `app.platform.shipping.fee`, zero for `SAFE_MEETUP`) is billed separately as `SHIPPING_FEE` to the system account; `totalAmount` stays goods-only. Refunded once only on full cancellation (`shippingFeeRefunded`, `EscrowService.refundShippingFee`), never on post-delivery refunds. Seller views null it and add `sellerGross` / `sellerCommission` (`OrderQueryService.applySellerEarnings`).
- **Free shipping (`OrderCreationService.applyShipping`):** cargo orders with post-coupon goods total >= `app.platform.shipping.free-threshold` (`FREE_SHIPPING_THRESHOLD`, default 1000, zero disables) set `shippingFee` = 0 and `sellerShippingCharge` = flat fee (fixed at order time). Buyer views hide `sellerShippingCharge`; seller views add `sellerShippingDeduction`.
- **Banned seller (`BannedSellerOrderCancellationListener`):** after `UserBannedEvent` commits, unshipped single-seller cargo orders cancel and refund (`OrderCancellationService.cancelForRestrictedSeller`, one tx/order, cause `SELLER_RESTRICTED`). `OrderCompletionScheduler` re-sweeps via `OrderRepository.findIdsOfRestrictedSellerOrders` (`BLOCKED` seller or active sanction with source in `SanctionSource.CANCELS_OPEN_SALES`). Partial action restrictions never cancel sales; mixed-seller and meetup orders follow normal deadlines.
- **State & policy ownership:** `Order` owns status transitions; permissions live in `order/policy`, meetup code rules in `MeetupCodes`. Update `OrderViewPolicy` alongside policy changes; rejected transitions emit no events.
- **Safe Meetup Handshake:** `MEETUP_PENDING` orders verify via 6-digit SHA-256 OTP or QR (`MEETUP_CODE_TTL_MINUTES`, `OrderMeetupService.verifyMeetupCode` -> `HANDOVER_CONFIRMED`). `MEETUP_CODE_MAX_ATTEMPTS` wrong codes lock for `MEETUP_CODE_LOCK_MINUTES` (`VERIFICATION_LOCKED`), lifted after expiry or code regeneration.
- **Failure rollback:** failed `CheckoutOrchestrator.executeCheckout` rolls back cleanly (no `CANCELLED` order persisted). Failed system cancellations roll back their order transaction and retry next run.
- **Synchronous Itemized Compensation (`OrderItemCompensationPlanner` & `OrderCompensationPersistenceService`):**
  - **Cancel (`OrderCancellationPolicy`):** `OrderStatus.CANCELLABLE_STATUSES` (`PENDING`, `CONFIRMED`, `MEETUP_PENDING`, `VERIFICATION_LOCKED`). Writes `order_item_cancels`, refunds escrow, restores Redis/DB stock, enqueues `order.cancelled.v1`.
  - **Refund (`OrderRefundPolicy`):** `DELIVERED` within `REFUND_WINDOW_HOURS`. Writes `order_item_refunds`, calls `EscrowService.refund`, enqueues `order.refunded.v1`. `order` decides; `payment` moves money.
- **Campaign & Coupon Snapshots (`OrderCreationService`):** each `OrderItem` snapshots `campaignId`, `campaignName`, `originalUnitPrice`, `campaignDiscount` and `couponDiscount` (`order_items.coupon_discount`, V61). `unitPrice`/`totalPrice` stay net of coupon; `EscrowService.hold` turns coupon share into seller subsidy, shown in `OrderEmailListener.sendSellerEmail` (`sale-notification.html`).
- **Viewer state (`OrderViewPolicy`):** attaches `allowedActions` and deadlines; seller views add escrow-based `sellerTotal` and drop order-level money.
- **List search:** `orderNumber` param performs partial search (`OrderListFilter.searchPattern()`, `SearchText`): buyers match order no, item title or seller name; sellers match order no, buyer name or their item title (Turkish-folded, LIKE-escaped).

## Redis, Outbox & Kafka
- Outbox table `order_outbox_events`, polled by `OrderOutboxWorker` -> topics `order.cancelled.v1` (`OrderCancelledKafkaEvent`) and `order.refunded.v1` (`OrderRefundedKafkaEvent`), one tx per event; unknown types fail instead of marking `PROCESSED`. Compensation runs synchronously in the business transaction.

## API (`OrderController`, `/api/v1/orders`)
- **Buyer:** `POST /checkout` · `GET /` (paginated) · `GET /status-counts` · `GET /{id}` · `PUT /{id}/cancel` · `POST /{id}/refund` · `PUT /{id}/complete` · `PUT /{id}/address` · `PUT /{id}/notes` · `PUT /{id}/name`.
- **Seller:** `GET /seller` · `GET /seller/status-counts` · `GET /seller/{id}` · `GET /seller/pending-escrow-amount` · `PUT /{id}/ship` (`OrderShipRequest`).
- **Meetup:** `POST /{orderNumber}/verify-meetup` · `POST /{orderNumber}/confirm-handover-completion` · `POST /{orderNumber}/regenerate-meetup-code` · `GET /{orderNumber}/qr-code` (PNG, buyer only).
