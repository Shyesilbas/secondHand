package com.serhat.secondhand.support.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record SupportRequestItemDto(
        Long orderItemId,
        UUID listingId,
        String listingNo,
        String listingTitle,
        Long sellerId,
        String sellerEmail,
        Integer quantity,
        BigDecimal totalPrice
) {
}
