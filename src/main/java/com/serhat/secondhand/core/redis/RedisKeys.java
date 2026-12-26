package com.serhat.secondhand.core.redis;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Every Redis key the code writes itself. Spring cache names stay in {@code CacheConfig}.
 * <p>
 * The {@code v4:} here only marks the format of each key; it does not follow {@code CacheConfig.CACHE_VERSION}.
 * Raising the cache version is routine, while renaming one of these keys drops live state: stock holds, payment
 * idempotency marks, revoked sessions, lockouts. The {@code auth:} and {@code ratelimit:} keys carry no version;
 * adding one would forget revoked tokens and failed logins, so they keep their names.
 */
public final class RedisKeys {

    /** Prefixes the stock reconciliation scans. */
    public static final String STOCK_PREFIX = "v4:inventory:stock:";
    public static final String STOCK_RESERVATION_PREFIX = "v4:inventory:reservation:";
    public static final String STOCK_HOLDS_PREFIX = "v4:inventory:holds:";
    public static final String STOCK_PENDING_PURCHASE_PREFIX = "v4:inventory:pending:";

    public static final String COMPLAINT_QUEUE = "v4:complaints:delayed_queue";
    public static final String COMPLAINT_APPEAL_QUEUE = "v4:complaints:appeal_queue";
    public static final String COMPLAINT_WORKER_LOCK = "v4:lock:complaint:worker";
    /** ShedLock appends the environment and the lock name. */
    public static final String SCHEDULER_LOCK_PREFIX = "v4:lock:scheduler";

    /** Pub/Sub channel, not a stored key. */
    public static final String WEBSOCKET_FANOUT_CHANNEL = "v4:ws:fanout";

    /** The location catalog has its own version: raise it when the stored structure changes. */
    public static final String LOCATION_CITIES = "v6:catalog:locations:cities";
    public static final String LOCATION_DISTRICTS = "v6:catalog:locations:districts";
    public static final String LOCATION_NEIGHBORHOODS = "v6:catalog:locations:neighborhoods";

    private RedisKeys() {
    }

    // Stock. listingId is the last segment of every hold, so reconciliation sums holds per listing the same way.

    public static String stock(UUID listingId) {
        return STOCK_PREFIX + listingId;
    }

    public static String stockReservation(Long userId, UUID listingId) {
        return STOCK_RESERVATION_PREFIX + userId + ":" + listingId;
    }

    /**
     * Hash of userId to the units that user's reservation took from stock. The reservation key ends with its TTL;
     * the entry stays until the units are given back or bought, so they are never lost or returned twice.
     */
    public static String stockHolds(UUID listingId) {
        return STOCK_HOLDS_PREFIX + listingId;
    }

    public static String stockPendingPurchase(Long orderItemId, UUID listingId) {
        return STOCK_PENDING_PURCHASE_PREFIX + orderItemId + ":" + listingId;
    }

    // Money

    public static String paymentIdempotency(String idempotencyKey) {
        return "v4:payment:idempotency:" + idempotencyKey;
    }

    public static String paymentOtpFailures(Long userId) {
        return "v4:payment:otp_fail:" + userId;
    }

    public static String couponGlobalUsage(String couponCode) {
        return "v4:coupon:usage:global:" + couponCode.toUpperCase();
    }

    public static String couponUserUsage(String couponCode, Long userId) {
        return "v4:coupon:usage:user:" + couponCode.toUpperCase() + ":" + userId;
    }

    // Sessions and login protection

    public static String accessRevoked(Long userId) {
        return "auth:access-revoked:" + userId;
    }

    public static String adminAccessRevoked(Long adminId) {
        return "auth:admin-access-revoked:" + adminId;
    }

    public static String accessTokenRevoked(String tokenId) {
        return "auth:access-token-revoked:" + tokenId;
    }

    public static String loginFailuresByAccount(String identifier, String clientIp) {
        return "auth:login-fail:account:" + identifier + ":" + clientIp;
    }

    public static String loginFailuresByIp(String clientIp) {
        return "auth:login-fail:ip:" + clientIp;
    }

    public static String passwordResetRequests(String emailHash) {
        return "auth:pwreset:requests:" + emailHash;
    }

    // Restrictions and rate limits

    public static String userRestriction(Long userId) {
        return "v4:user:restriction:" + userId;
    }

    public static String requestRateLimit(String category, String clientIp, long windowIndex) {
        return "ratelimit:" + category + ":" + clientIp + ":" + windowIndex;
    }

    public static String complaintRateLimit(Long userId) {
        return "v4:rate_limit:complaint:user:" + userId;
    }

    public static String auraSearchRateLimit(Long userId) {
        return "v4:rate_limit:aura_search:user:" + userId;
    }

    // Aura

    public static String aiDailyBudget(LocalDate day) {
        return "v4:ai:budget:daily:" + day;
    }

    public static String aiSummaryNewReviews(String summaryKey) {
        return "v4:ai:summary:new_reviews:" + summaryKey;
    }

    public static String aiSummaryCooldown(String targetType, Object targetId) {
        return "v4:ai:summary:cooldown:" + targetType + ":" + targetId;
    }

    public static String aiSummaryIpLimit(String clientIp) {
        return "v4:ai:summary:ip:" + clientIp;
    }

    // Listing activity

    public static String listingActiveViewers(UUID listingId) {
        return "v4:listing:active_viewers:" + listingId;
    }

    public static String listingViewDedup(String viewer, UUID listingId) {
        return "v4:listing:view:dedup:" + viewer + ":" + listingId;
    }

    public static String listingShowcaseActive(UUID listingId) {
        return "v4:listing:showcase:active:" + listingId;
    }

    public static String listingInCartUsers(UUID listingId) {
        return "v4:cart:in_cart_users:" + listingId;
    }
}
