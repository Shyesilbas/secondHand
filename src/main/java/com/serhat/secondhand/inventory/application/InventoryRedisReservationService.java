package com.serhat.secondhand.inventory.application;

import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.redis.RedisKeys;
import com.serhat.secondhand.inventory.util.InventoryErrorCodes;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ClassPathResource;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.scripting.support.ResourceScriptSource;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class InventoryRedisReservationService {

    private final StringRedisTemplate stringRedisTemplate;
    private final InventoryService inventoryService;

    private DefaultRedisScript<Long> reserveScript;
    private DefaultRedisScript<Long> releaseScript;
    private DefaultRedisScript<Long> reserveWithTtlScript;
    private DefaultRedisScript<Long> cancelUserReservationScript;
    private DefaultRedisScript<Long> reclaimExpiredHoldsScript;
    private DefaultRedisScript<Long> consumeReservationScript;
    private DefaultRedisScript<Long> compareAndSetStockScript;

    private static final long DEFAULT_RESERVATION_TTL_SECONDS = 900; // 15 minutes

    // Payment reuses the hold taken when checkout opened. Its ended units can go to another buyer at once, so a
    // reused hold is kept at least this long; otherwise it could end while the payment transaction runs.
    private static final long MIN_REMAINING_HOLD_SECONDS = 120;

    // Satın alınmış ama PostgreSQL stoğundan henüz düşülmemiş miktar bu süre boyunca tutulur.
    // InventoryKafkaConsumer düşümü commit ettikten sonra işareti siler; süre yalnızca kaybolan silmeler için emniyettir.
    static final Duration PENDING_PURCHASE_TTL = Duration.ofHours(24);

    @PostConstruct
    public void init() {
        reserveScript = script("reserve_stock.lua");
        releaseScript = script("release_stock.lua");
        reserveWithTtlScript = script("reserve_stock_with_ttl.lua");
        cancelUserReservationScript = script("cancel_user_reservation.lua");
        reclaimExpiredHoldsScript = script("reclaim_expired_holds.lua");
        consumeReservationScript = script("consume_reservation.lua");
        compareAndSetStockScript = script("compare_and_set_stock.lua");
    }

    private static DefaultRedisScript<Long> script(String fileName) {
        DefaultRedisScript<Long> script = new DefaultRedisScript<>();
        script.setScriptSource(new ResourceScriptSource(new ClassPathResource("scripts/" + fileName)));
        script.setResultType(Long.class);
        return script;
    }

    /**
     * Holds {@code quantity} units for the user. When the stock is short, units of other buyers' ended holds are
     * given back first and the reservation is tried once more, so nobody waits for the reconciliation job.
     * A running hold of enough units is reused and its time is not restarted.
     */
    public void reserveStockWithTtl(Long userId, UUID listingId, int quantity, Long ttlSeconds) {
        long effectiveTtl = (ttlSeconds != null && ttlSeconds > 0) ? ttlSeconds : DEFAULT_RESERVATION_TTL_SECONDS;
        reserve(userId, listingId, quantity, effectiveTtl, Math.min(MIN_REMAINING_HOLD_SECONDS, effectiveTtl));
    }

    /**
     * Like {@link #reserveStockWithTtl}, but a running hold of the user is extended to the full {@code ttlSeconds}.
     * For an accepted offer: its buyer may already hold the units for a checkout that ends much sooner.
     */
    public void reserveStockForAtLeast(Long userId, UUID listingId, int quantity, long ttlSeconds) {
        reserve(userId, listingId, quantity, ttlSeconds, ttlSeconds);
    }

    private void reserve(Long userId, UUID listingId, int quantity, long ttlSeconds, long minRemainingSeconds) {
        int currentDbStock = inventoryService.getAvailableQuantity(listingId);

        Long result = tryReserve(userId, listingId, quantity, currentDbStock, ttlSeconds, minRemainingSeconds);
        if (isRefused(result) && reclaimExpiredHolds(listingId, currentDbStock) > 0) {
            result = tryReserve(userId, listingId, quantity, currentDbStock, ttlSeconds, minRemainingSeconds);
        }
        if (isRefused(result)) {
            log.warn("Insufficient stock in Redis for listing {}. Requested: {} by user: {}", listingId, quantity, userId);
            throw new BusinessException(InventoryErrorCodes.INSUFFICIENT_STOCK);
        }

        log.info("Successfully reserved {} items with TTL ({}s) for user {} on listing {}. Remaining: {}",
                quantity, ttlSeconds, userId, listingId, result);
    }

    private Long tryReserve(Long userId, UUID listingId, int quantity, int currentDbStock,
                            long ttlSeconds, long minRemainingSeconds) {
        return stringRedisTemplate.execute(
                reserveWithTtlScript,
                List.of(RedisKeys.stock(listingId), RedisKeys.stockReservation(userId, listingId), RedisKeys.stockHolds(listingId)),
                String.valueOf(quantity),
                String.valueOf(currentDbStock),
                String.valueOf(ttlSeconds),
                String.valueOf(userId),
                String.valueOf(minRemainingSeconds)
        );
    }

    private static boolean isRefused(Long scriptResult) {
        return scriptResult == null || scriptResult < 0;
    }

    /**
     * Gives the units of the listing's ended reservations back to Redis stock.
     * @param dbAvailable PostgreSQL available quantity; stock is never raised above it minus the running holds
     * @return the units whose reservation had ended
     */
    public long reclaimExpiredHolds(UUID listingId, int dbAvailable) {
        Long freed = stringRedisTemplate.execute(
                reclaimExpiredHoldsScript,
                List.of(RedisKeys.stock(listingId), RedisKeys.stockHolds(listingId)),
                RedisKeys.STOCK_RESERVATION_PREFIX,
                listingId.toString(),
                String.valueOf(dbAvailable)
        );
        if (freed == null || freed <= 0) {
            return 0;
        }
        log.info("Reclaimed {} units of ended reservations on listing {}", freed, listingId);
        return freed;
    }

    public void cancelUserReservation(Long userId, UUID listingId) {
        Long result = stringRedisTemplate.execute(
                cancelUserReservationScript,
                List.of(RedisKeys.stock(listingId), RedisKeys.stockReservation(userId, listingId), RedisKeys.stockHolds(listingId)),
                String.valueOf(userId)
        );

        log.info("Cancelled reservation for user {} on listing {}. Restored: {}", userId, listingId, result != null && result > 0);
    }

    /**
     * Turns the buyer's hold into a pending-purchase marker in one atomic step, so the reconciliation job never
     * sees neither. The units stay taken until InventoryKafkaConsumer deducts them in PostgreSQL and calls
     * {@link #clearPendingPurchase}. If the hold had ended and was reclaimed, the units are taken again.
     */
    public void consumeReservationOnPurchase(Long userId, UUID listingId, Long orderItemId, int quantity) {
        Long held = stringRedisTemplate.execute(
                consumeReservationScript,
                List.of(RedisKeys.stock(listingId), RedisKeys.stockReservation(userId, listingId),
                        RedisKeys.stockHolds(listingId), RedisKeys.stockPendingPurchase(orderItemId, listingId)),
                String.valueOf(userId),
                String.valueOf(quantity),
                String.valueOf(PENDING_PURCHASE_TTL.toSeconds())
        );
        if (held == null || held < quantity) {
            log.warn("User {} bought {} units of listing {} but held only {}", userId, quantity, listingId, held);
        }
        log.info("Converted the hold of user {} on listing {} to pending purchase of order item {} ({} units)",
                userId, listingId, orderItemId, quantity);
    }

    public void clearPendingPurchase(UUID listingId, Long orderItemId) {
        String pendingKey = RedisKeys.stockPendingPurchase(orderItemId, listingId);
        stringRedisTemplate.delete(pendingKey);
        log.info("Cleared pending purchase marker {} after PostgreSQL stock deduction", pendingKey);
    }

    /**
     * Sets the Redis stock to {@code correctedStock} only if it still equals {@code observedStock}.
     * @return true when the correction was written, false when the stock changed concurrently
     */
    public boolean compareAndSetStock(UUID listingId, String observedStock, int correctedStock) {
        Long result = stringRedisTemplate.execute(
                compareAndSetStockScript,
                Collections.singletonList(RedisKeys.stock(listingId)),
                observedStock,
                String.valueOf(correctedStock)
        );
        return result != null && result == 1L;
    }

    public Long getReservationRemainingTtl(Long userId, UUID listingId) {
        if (userId == null || listingId == null) return 0L;
        String reservationKey = RedisKeys.stockReservation(userId, listingId);
        Long ttl = stringRedisTemplate.getExpire(reservationKey);
        return (ttl != null && ttl > 0) ? ttl : 0L;
    }

    public void reserveStock(UUID listingId, int quantity) {
        String stockKey = RedisKeys.stock(listingId);
        int currentDbStock = inventoryService.getAvailableQuantity(listingId);

        Long result = stringRedisTemplate.execute(
                reserveScript,
                Collections.singletonList(stockKey),
                String.valueOf(quantity),
                String.valueOf(currentDbStock)
        );

        if (result == null || result < 0) {
            log.warn("Insufficient stock in Redis for listing {}. Requested: {}", listingId, quantity);
            throw new BusinessException(InventoryErrorCodes.INSUFFICIENT_STOCK);
        }

        log.info("Successfully reserved {} items in Redis for listing {}. Remaining in Redis: {}", quantity, listingId, result);
    }

    public void releaseStock(UUID listingId, int quantity) {
        String stockKey = RedisKeys.stock(listingId);

        Long result = stringRedisTemplate.execute(
                releaseScript,
                Collections.singletonList(stockKey),
                String.valueOf(quantity)
        );

        if (result != null && result < 0) {
            log.info("Redis stock key for listing {} is absent; release of {} skipped, next reservation loads it from PostgreSQL",
                    listingId, quantity);
            return;
        }
        log.info("Released {} items in Redis for listing {}. New Redis stock: {}", quantity, listingId, result);
    }
}

