package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.shipping.entity.enums.ShippingStatus;

import java.time.LocalDateTime;

public record AdminShippingDto(
        ShippingStatus status,
        String providerName,
        String trackingNumber,
        String trackingUrl,
        LocalDateTime inTransitAt,
        LocalDateTime deliveredAt,
        LocalDateTime estimatedDeliveryDate
) {
}
