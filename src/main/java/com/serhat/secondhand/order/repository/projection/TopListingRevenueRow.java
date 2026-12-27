package com.serhat.secondhand.order.repository.projection;

import java.math.BigDecimal;
import java.util.UUID;

public record TopListingRevenueRow(UUID listingId, BigDecimal revenue, long orderCount) {
    public TopListingRevenueRow(UUID listingId, BigDecimal revenue, Long orderCount) {
        this(listingId, revenue, orderCount != null ? orderCount : 0L);
    }
}
