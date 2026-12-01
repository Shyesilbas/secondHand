package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.payment.entity.PaymentStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AdminEscrowItemDto(
        Long id,
        Long orderItemId,
        String listingTitle,
        String listingNo,
        Long sellerId,
        String sellerEmail,
        BigDecimal amount,
        BigDecimal commissionAmount,
        BigDecimal platformSubsidy,
        BigDecimal shippingDeduction,
        PaymentStatus status,
        LocalDateTime blockedAt,
        LocalDateTime releasedAt,
        LocalDateTime refundedAt
) {
}
