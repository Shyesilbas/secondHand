package com.serhat.secondhand.inventory.application;

import com.serhat.secondhand.core.redis.RedisKeys;
import com.serhat.secondhand.inventory.domain.entity.Inventory;
import com.serhat.secondhand.inventory.domain.repository.InventoryRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.Optional;


@Service
@RequiredArgsConstructor
@Slf4j
public class StockReservationReconciliationScheduler {

    private static final int INVENTORY_BATCH_SIZE = 500;
    private static final int REDIS_BATCH_SIZE = 500;

    private final StringRedisTemplate redisTemplate;
    private final InventoryRepository inventoryRepository;
    private final InventoryRedisReservationService redisReservationService;

    /**
     * Periodic sweeper ({@code app.inventory.reconciliation.interval}) that heals drift between Redis stock and PostgreSQL inventory,
     * for example after a lost Redis write or a stock change made directly in PostgreSQL. It first gives back the
     * units of ended reservations nobody has asked for since (a refused reservation reclaims them itself).
     * <p>
     * Expected Redis stock = PostgreSQL available quantity − holds − pending purchases
     * (paid, not yet deducted in PostgreSQL by InventoryKafkaConsumer).
     * <p>
     * A hold counts until its units are given back, even when its reservation key has just ended.
     * Read order matters: the stock value is observed first, then holds, then pending purchases,
     * then PostgreSQL. A hold that moves between these reads is counted twice at worst (correction too low,
     * fixed on the next run), never missed. The write is a Lua compare-and-set against the observed value,
     * so a reservation, cancellation or release made during the run is never overwritten.
     */
    @Scheduled(fixedDelayString = "${app.inventory.reconciliation.interval}", initialDelayString = "PT1M")
    @SchedulerLock(name = "stockReservationReconciliationScheduler", lockAtMostFor = "PT4M30S", lockAtLeastFor = "PT30S")
    public void reconcileOrphanedStockReservations() {
        try {
            reclaimExpiredHolds();

            // SCAN instead of KEYS (KEYS blocks Redis)
            Map<String, String> observedStock = new LinkedHashMap<>();
            readValues(scan(RedisKeys.STOCK_PREFIX + "*")).forEach((stockKey, value) ->
                    observedStock.put(stockKey.substring(RedisKeys.STOCK_PREFIX.length()), value));

            Map<String, Integer> heldByListing = new HashMap<>();
            Set<String> unreadableListings = new HashSet<>();
            sumByListing(readHolds(), heldByListing, unreadableListings);
            sumByListing(readValues(scan(RedisKeys.STOCK_PENDING_PURCHASE_PREFIX + "*")), heldByListing, unreadableListings);

            Map<UUID, Inventory> inventoryByListing = loadInventories(observedStock.keySet());
            observedStock.forEach((listingIdStr, observed) -> {
                if (unreadableListings.contains(listingIdStr)) {
                    // An unreadable hold cannot be counted; correcting without it could hand out held units
                    log.warn("[STOCK RECONCILIATION] Listing {} has a non-numeric hold; skipped", listingIdStr);
                    return;
                }
                reconcileListing(listingIdStr, observed, heldByListing, inventoryByListing);
            });
        } catch (Exception ex) {
            log.error("Error during stock reservation reconciliation", ex);
        }
    }

    private void reclaimExpiredHolds() {
        Set<String> listingIds = new HashSet<>();
        scan(RedisKeys.STOCK_HOLDS_PREFIX + "*").forEach(key ->
                listingIds.add(key.substring(RedisKeys.STOCK_HOLDS_PREFIX.length())));
        loadInventories(listingIds).forEach((listingId, inventory) ->
                redisReservationService.reclaimExpiredHolds(listingId, inventory.getAvailableQuantity()));
    }

    /**
     * Units taken from stock per reservation key. The holds hash is the record; a reservation key without an
     * entry (written before the hash existed) counts with its own value.
     */
    private Map<String, String> readHolds() {
        Map<String, String> holds = new HashMap<>(readValues(scan(RedisKeys.STOCK_RESERVATION_PREFIX + "*")));
        for (String holdsKey : scan(RedisKeys.STOCK_HOLDS_PREFIX + "*")) {
            String listingId = holdsKey.substring(RedisKeys.STOCK_HOLDS_PREFIX.length());
            redisTemplate.<String, String>opsForHash().entries(holdsKey).forEach((userId, quantity) ->
                    holds.put(RedisKeys.STOCK_RESERVATION_PREFIX + userId + ":" + listingId, quantity));
        }
        return holds;
    }

    // One IN query per batch instead of one query per stock key.
    private Map<UUID, Inventory> loadInventories(Set<String> listingIdStrs) {
        List<UUID> ids = new ArrayList<>();
        for (String idStr : listingIdStrs) {
            try {
                ids.add(UUID.fromString(idStr));
            } catch (IllegalArgumentException ignored) {
                // malformed key; reconcileListing logs and skips it
            }
        }
        Map<UUID, Inventory> result = new HashMap<>();
        for (int from = 0; from < ids.size(); from += INVENTORY_BATCH_SIZE) {
            List<UUID> batch = ids.subList(from, Math.min(from + INVENTORY_BATCH_SIZE, ids.size()));
            inventoryRepository.findByListingIdIn(batch).forEach(inv -> result.put(inv.getListingId(), inv));
        }
        return result;
    }

    private void reconcileListing(String listingIdStr, String observed, Map<String, Integer> heldByListing,
                                  Map<UUID, Inventory> inventoryByListing) {
        UUID listingId;
        int observedStock;
        try {
            listingId = UUID.fromString(listingIdStr);
            observedStock = Integer.parseInt(observed);
        } catch (IllegalArgumentException ex) {
            log.warn("[STOCK RECONCILIATION] Skipping malformed stock key or value: {}={}", listingIdStr, observed);
            return;
        }

        Optional.ofNullable(inventoryByListing.get(listingId)).ifPresent(inventory -> {
            int held = heldByListing.getOrDefault(listingIdStr, 0);
            int expected = inventory.getAvailableQuantity() - held;
            if (expected < 0) {
                log.warn("[STOCK RECONCILIATION] Listing {} holds ({}) exceed PostgreSQL available quantity ({}); clamping Redis stock to 0",
                        listingId, held, inventory.getAvailableQuantity());
                expected = 0;
            }
            if (observedStock == expected) {
                return;
            }
            boolean written = redisReservationService.compareAndSetStock(listingId, observed, expected);
            if (written) {
                log.warn("[STOCK RECONCILIATION] Listing {} stock drift healed. Redis: {} -> {} (DB available: {}, held: {})",
                        listingId, observedStock, expected, inventory.getAvailableQuantity(), held);
            } else {
                log.info("[STOCK RECONCILIATION] Listing {} stock changed during reconciliation; correction deferred to next run",
                        listingId);
            }
        });
    }

    // Reservation and pending-purchase keys both end with ":{listingId}" and hold a quantity
    private void sumByListing(Map<String, String> quantityByKey, Map<String, Integer> heldByListing, Set<String> unreadableListings) {
        quantityByKey.forEach((key, value) -> {
            String listingIdStr = key.substring(key.lastIndexOf(':') + 1);
            try {
                heldByListing.merge(listingIdStr, Integer.parseInt(value), Integer::sum);
            } catch (NumberFormatException ex) {
                unreadableListings.add(listingIdStr);
            }
        });
    }

    // One MGET per batch instead of one GET per key; keys that expired between SCAN and MGET are left out.
    private Map<String, String> readValues(List<String> keys) {
        Map<String, String> result = new LinkedHashMap<>();
        for (int from = 0; from < keys.size(); from += REDIS_BATCH_SIZE) {
            List<String> batch = keys.subList(from, Math.min(from + REDIS_BATCH_SIZE, keys.size()));
            List<String> values = redisTemplate.opsForValue().multiGet(batch);
            if (values == null || values.size() != batch.size()) {
                // An incomplete read would miss holds and hand out reserved units; stop this run instead
                throw new IllegalStateException("MGET returned an incomplete result for " + batch.size() + " keys");
            }
            for (int i = 0; i < batch.size(); i++) {
                if (values.get(i) != null) {
                    result.put(batch.get(i), values.get(i));
                }
            }
        }
        return result;
    }

    private List<String> scan(String pattern) {
        List<String> keys = new ArrayList<>();
        try (Cursor<String> cursor = redisTemplate.scan(ScanOptions.scanOptions().match(pattern).count(500).build())) {
            cursor.forEachRemaining(keys::add);
        }
        return keys;
    }
}
