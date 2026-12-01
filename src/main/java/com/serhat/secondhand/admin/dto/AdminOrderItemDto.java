package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;

import java.math.BigDecimal;
import java.util.UUID;

public record AdminOrderItemDto(
        Long id,
        UUID listingId,
        String listingNo,
        String listingTitle,
        ListingType listingType,
        ListingStatus listingStatus,
        Long sellerId,
        String sellerEmail,
        Integer quantity,
        BigDecimal unitPrice,
        BigDecimal totalPrice,
        String campaignName,
        BigDecimal campaignDiscount,
        BigDecimal couponDiscount
) {
}
