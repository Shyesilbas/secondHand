package com.serhat.secondhand.dashboard.application.port;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

public record ActiveDeliveryOrder(
        Long orderId,
        String orderNumber,
        String status,
        UUID listingId,
        String listingTitle,
        String listingImageUrl,
        BigDecimal totalAmount,
        Long sellerId,
        String sellerName,
        LocalDateTime createdAt,
        String trackingNumber,
        String carrierName
) {
}
