package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.listing.domain.entity.enums.base.Currency;
import com.serhat.secondhand.order.entity.enums.DeliveryMethod;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.payment.entity.PaymentStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record AdminOrderSummaryDto(
        Long id,
        String orderNumber,
        Long buyerId,
        String buyerEmail,
        String buyerName,
        OrderStatus status,
        PaymentStatus paymentStatus,
        DeliveryMethod deliveryMethod,
        BigDecimal totalAmount,
        Currency currency,
        long itemCount,
        LocalDateTime createdAt
) {
}
