package com.serhat.secondhand.order.repository.projection;

import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;

import java.math.BigDecimal;

public record CategorySalesProjection(ListingType listingType, BigDecimal amount, long orderCount) {
    public CategorySalesProjection(ListingType listingType, BigDecimal amount, Long orderCount) {
        this(listingType, amount, orderCount != null ? orderCount : 0L);
    }
}
