package com.serhat.secondhand.order.repository.projection;

import com.serhat.secondhand.order.entity.enums.OrderStatus;

import java.math.BigDecimal;

public record BuyerOrderStatusRow(
        OrderStatus status,
        long currentCount,
        BigDecimal currentAmount,
        BigDecimal previousAmount
) {
    public BuyerOrderStatusRow(OrderStatus status, Long currentCount, BigDecimal currentAmount, BigDecimal previousAmount) {
        this(status, currentCount != null ? currentCount : 0L, currentAmount, previousAmount);
    }
}
