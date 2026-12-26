package com.serhat.secondhand.core.redis;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Pins every key by its exact text. A renamed key loses the state stored under the old name (stock holds, payment
 * idempotency marks, revoked sessions), so a failure here means: change the code back, or plan a migration.
 */
class RedisKeysTest {

    private static final UUID LISTING = UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final String ID = LISTING.toString();

    @Test
    void stockKeys() {
        assertThat(RedisKeys.stock(LISTING)).isEqualTo("v4:inventory:stock:" + ID);
        assertThat(RedisKeys.stockReservation(7L, LISTING)).isEqualTo("v4:inventory:reservation:7:" + ID);
        assertThat(RedisKeys.stockHolds(LISTING)).isEqualTo("v4:inventory:holds:" + ID).startsWith(RedisKeys.STOCK_HOLDS_PREFIX);
        assertThat(RedisKeys.stockPendingPurchase(77L, LISTING)).isEqualTo("v4:inventory:pending:77:" + ID);
        assertThat(RedisKeys.stock(LISTING)).startsWith(RedisKeys.STOCK_PREFIX);
        assertThat(RedisKeys.stockReservation(7L, LISTING)).startsWith(RedisKeys.STOCK_RESERVATION_PREFIX);
        assertThat(RedisKeys.stockPendingPurchase(77L, LISTING)).startsWith(RedisKeys.STOCK_PENDING_PURCHASE_PREFIX);
    }

    @Test
    void moneyKeys() {
        assertThat(RedisKeys.paymentIdempotency("abc")).isEqualTo("v4:payment:idempotency:abc");
        assertThat(RedisKeys.paymentOtpFailures(7L)).isEqualTo("v4:payment:otp_fail:7");
        assertThat(RedisKeys.couponGlobalUsage("kod5")).isEqualTo("v4:coupon:usage:global:KOD5");
        assertThat(RedisKeys.couponUserUsage("kod5", 7L)).isEqualTo("v4:coupon:usage:user:KOD5:7");
    }

    @Test
    void sessionAndLoginKeys() {
        assertThat(RedisKeys.accessRevoked(7L)).isEqualTo("auth:access-revoked:7");
        assertThat(RedisKeys.adminAccessRevoked(3L)).isEqualTo("auth:admin-access-revoked:3");
        assertThat(RedisKeys.accessTokenRevoked("jti")).isEqualTo("auth:access-token-revoked:jti");
        assertThat(RedisKeys.loginFailuresByAccount("a@b.c", "1.2.3.4")).isEqualTo("auth:login-fail:account:a@b.c:1.2.3.4");
        assertThat(RedisKeys.loginFailuresByIp("1.2.3.4")).isEqualTo("auth:login-fail:ip:1.2.3.4");
        assertThat(RedisKeys.passwordResetRequests("hash")).isEqualTo("auth:pwreset:requests:hash");
    }

    @Test
    void restrictionAndLimitKeys() {
        assertThat(RedisKeys.userRestriction(7L)).isEqualTo("v4:user:restriction:7");
        assertThat(RedisKeys.requestRateLimit("auth", "1.2.3.4", 42)).isEqualTo("ratelimit:auth:1.2.3.4:42");
        assertThat(RedisKeys.complaintRateLimit(7L)).isEqualTo("v4:rate_limit:complaint:user:7");
        assertThat(RedisKeys.auraSearchRateLimit(7L)).isEqualTo("v4:rate_limit:aura_search:user:7");
    }

    @Test
    void auraKeys() {
        assertThat(RedisKeys.aiDailyBudget(LocalDate.of(2026, 1, 2))).isEqualTo("v4:ai:budget:daily:2026-01-02");
        assertThat(RedisKeys.aiSummaryNewReviews("user:7")).isEqualTo("v4:ai:summary:new_reviews:user:7");
        assertThat(RedisKeys.aiSummaryCooldown("user", 7L)).isEqualTo("v4:ai:summary:cooldown:user:7");
        assertThat(RedisKeys.aiSummaryIpLimit("1.2.3.4")).isEqualTo("v4:ai:summary:ip:1.2.3.4");
    }

    @Test
    void listingActivityKeys() {
        assertThat(RedisKeys.listingActiveViewers(LISTING)).isEqualTo("v4:listing:active_viewers:" + ID);
        assertThat(RedisKeys.listingViewDedup("ip:x", LISTING)).isEqualTo("v4:listing:view:dedup:ip:x:" + ID);
        assertThat(RedisKeys.listingShowcaseActive(LISTING)).isEqualTo("v4:listing:showcase:active:" + ID);
        assertThat(RedisKeys.listingInCartUsers(LISTING)).isEqualTo("v4:cart:in_cart_users:" + ID);
    }

    @Test
    void fixedKeys() {
        assertThat(RedisKeys.COMPLAINT_QUEUE).isEqualTo("v4:complaints:delayed_queue");
        assertThat(RedisKeys.COMPLAINT_APPEAL_QUEUE).isEqualTo("v4:complaints:appeal_queue");
        assertThat(RedisKeys.COMPLAINT_WORKER_LOCK).isEqualTo("v4:lock:complaint:worker");
        assertThat(RedisKeys.SCHEDULER_LOCK_PREFIX).isEqualTo("v4:lock:scheduler");
        assertThat(RedisKeys.WEBSOCKET_FANOUT_CHANNEL).isEqualTo("v4:ws:fanout");
        assertThat(RedisKeys.LOCATION_CITIES).isEqualTo("v6:catalog:locations:cities");
        assertThat(RedisKeys.LOCATION_DISTRICTS).isEqualTo("v6:catalog:locations:districts");
        assertThat(RedisKeys.LOCATION_NEIGHBORHOODS).isEqualTo("v6:catalog:locations:neighborhoods");
    }
}
