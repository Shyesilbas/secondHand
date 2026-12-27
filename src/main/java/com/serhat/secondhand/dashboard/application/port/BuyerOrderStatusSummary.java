package com.serhat.secondhand.dashboard.application.port;

import java.math.BigDecimal;

public record BuyerOrderStatusSummary(
        String status,
        long orderCount,
        BigDecimal currentSpending,
        BigDecimal previousSpending
) {
}
