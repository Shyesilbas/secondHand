# Inventory Domain

Manages listing stock (`inventory` table) and high-concurrency reservations using atomic Redis Lua scripts (`InventoryRedisReservationService`), asynchronous PostgreSQL stock deduction via Kafka (`InventoryKafkaConsumer`), and periodic drift healing (`StockReservationReconciliationScheduler`).

> [!NOTE]
> **Related Documentation & Runbooks:**
> - **Architecture Deep Dive:** [`docs/stock-reservation-and-reconciliation.md`](/docs/stock-reservation-and-reconciliation.md) (sequence flow, Lua script logic, reconciliation math)
> - **Architecture Deep Dive:** [`docs/checkout-pipeline-and-distributed-transaction-flow.md`](/docs/checkout-pipeline-and-distributed-transaction-flow.md)
> - **Frontend Module:** [`secondhand-frontend/src/cart/README.md`](/secondhand-frontend/src/cart/README.md)
> - **Key Entry Points:** [`InventoryService`](application/InventoryService.java) · [`InventoryRedisReservationService`](application/InventoryRedisReservationService.java) · [`InventoryKafkaConsumer`](application/InventoryKafkaConsumer.java) · [`StockReservationReconciliationScheduler`](application/StockReservationReconciliationScheduler.java)

## Business Rules & Invariants
- **Zero Over-Selling without DB Row Locks:** Stock checks and holds run as single-threaded Redis Lua scripts rather than `SELECT ... FOR UPDATE`.
- **Anti-Hoarding TTL:** Checkout holds (`v4:inventory:reservation:{userId}:{listingId}`) expire after `DEFAULT_RESERVATION_TTL_SECONDS` (900s / 15m, `app.checkout.reservation-ttl-seconds`). A reused hold keeps at least `MIN_REMAINING_HOLD_SECONDS`, so it cannot end while its payment runs. An accepted offer extends the buyer's running hold to the payment deadline (`reserveStockForAtLeast`), and a later checkout never shortens it.
- **Ended Holds Return on Demand:** The units a reservation took stay recorded in `v4:inventory:holds:{listingId}` after its key expires. The owner can renew them; a reservation refused for lack of stock first reclaims the listing's ended holds and tries once more. An entry is removed in the same script that gives its units back, so they are never returned twice, and stock is never raised above PostgreSQL stock minus the running holds.
- **Idempotent Async DB Deduction (`ITEM_PURCHASE` Only):** `InventoryKafkaConsumer` consumes `payment.completed.v1`, deduplicates via `ProcessedKafkaEventRepository` (`processed_kafka_events`), deducts PostgreSQL stock only when `transactionType == ITEM_PURCHASE` (listing/showcase fee payments never touch stock), clears the `v4:inventory:pending:` marker after commit, and flips the listing to `ListingStatus.SOLD` when stock reaches `0`.
- **Reading Stock for Lists:** `getAvailableQuantities(listings)` answers a whole page with one query and the same fallback as `getAvailableQuantity` (no stock row: 1 while `ACTIVE`, otherwise 0). After a deduction the consumer drops only that seller's cached My Listings pages (`SellerListingsCacheVersion.invalidate`).
- **Compare-And-Set Drift Healing:** `StockReservationReconciliationScheduler` (`app.inventory.reconciliation.interval`) reads keys with `SCAN` and values with `MGET` batches (an incomplete batch stops the run), computes expected Redis stock (`PostgreSQL availableQuantity - holds - pending purchases`) after reclaiming ended holds and observing the current stock key first, then writes via `compare_and_set_stock.lua` so concurrent reservations made during the scan are never overwritten.

## Redis, Lua Scripts & Kafka
- **Redis Keys:**
  - `v4:inventory:stock:{listingId}` — unreserved available stock counter.
  - `v4:inventory:reservation:{userId}:{listingId}` — user checkout hold with TTL.
  - `v4:inventory:holds:{listingId}` — hash of `userId` to the units taken from stock; the entry outlives the reservation key until the units are given back or bought (no TTL).
  - `v4:inventory:pending:{orderItemId}:{listingId}` — paid quantity awaiting Kafka DB deduction (written after checkout commit, removed after consumer commit; 24h safety-net TTL).
- **Lua Scripts (`src/main/resources/scripts/`):**
  - `reserve_stock_with_ttl.lua` (check `>= qty`, init from DB if absent, decrement stock, write reservation with `EXPIRE` and the holds entry; `-1` if insufficient).
  - `cancel_user_reservation.lua` (delete user reservation and holds entry, increment stock if stock key exists).
  - `reclaim_expired_holds.lua` (give units of ended reservations back; on a refused reservation and in the reconciliation job).
  - `consume_reservation.lua` (after checkout commit: hold to pending marker in one step).
  - `release_stock.lua` (increment existing stock key on order cancel/refund).
  - `compare_and_set_stock.lua` (reconciliation CAS write).
- **Kafka Consumer:** `InventoryKafkaConsumer` on topic `payment.completed.v1`.
