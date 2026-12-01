package com.serhat.secondhand.coupon.entity;

/**
 * WHO may use the coupon (not IDs for rule-based buckets).
 */
public enum CouponAudience {
    /** Anyone eligible by dates/limits (legacy {@code for_all_users = true}). */
    ALL_USERS,
    /** Only users listed in coupon_eligible_users. */
    USER_ID_LIST,
    /**
     * Buyers who have never completed a paid order ({@code payment_status = COMPLETED}).
     * Typically ORDER_FIXED 300 TL, {@code usage_limit_per_user = 1}, no end date.
     */
    NEVER_ORDERED_FIRST_ORDER,
    /**
     * Users who have not completed a paid order within the last {@code inactivity_days} days
     * (includes both users who never ordered and dormant buyers).
     */
    NO_ORDER_IN_LAST_DAYS,
    /**
     * Win-back segment: users who completed at least one paid order historically,
     * but have not completed any paid order within the last {@code inactivity_days} days.
     */
    RETURNING_DORMANT_BUYERS,
    /** Only users with {@code accountVerified = true}. */
    VERIFIED_USERS_ONLY
}
