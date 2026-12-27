package com.serhat.secondhand.coupon.repository.projection;

import java.util.UUID;

public record CouponUsageCount(UUID couponId, long totalCount, long userCount) {
    public CouponUsageCount(UUID couponId, Long totalCount, Long userCount) {
        this(couponId, totalCount != null ? totalCount : 0L, userCount != null ? userCount : 0L);
    }
}
