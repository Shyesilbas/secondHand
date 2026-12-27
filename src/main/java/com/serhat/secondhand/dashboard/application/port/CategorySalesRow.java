package com.serhat.secondhand.dashboard.application.port;

import java.math.BigDecimal;

public record CategorySalesRow(String category, BigDecimal amount, long orderCount) {
}
