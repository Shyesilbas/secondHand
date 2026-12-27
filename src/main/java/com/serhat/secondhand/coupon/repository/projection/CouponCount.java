package com.serhat.secondhand.coupon.repository.projection;

import java.util.UUID;

public record CouponCount(UUID couponId, long totalCount) {
}
