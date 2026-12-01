package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.payment.entity.PaymentStatus;
import com.serhat.secondhand.payment.entity.PaymentTransactionType;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

public record AdminPaymentRefDto(
        UUID id,
        PaymentTransactionType transactionType,
        PaymentStatus status,
        boolean success,
        BigDecimal amount,
        String currency,
        Long fromUserId,
        String fromUserEmail,
        Long toUserId,
        String toUserEmail,
        Long orderItemId,
        String listingNo,
        String listingTitle,
        String providerName,
        LocalDateTime processedAt
) {
}
