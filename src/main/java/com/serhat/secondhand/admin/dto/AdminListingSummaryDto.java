package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.listing.domain.entity.enums.base.Currency;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

public record AdminListingSummaryDto(
        UUID id,
        String listingNo,
        String title,
        ListingType listingType,
        ListingStatus status,
        BigDecimal price,
        Currency currency,
        Long sellerId,
        String sellerEmail,
        String sellerName,
        long complaintCount,
        LocalDateTime createdAt
) {
}
