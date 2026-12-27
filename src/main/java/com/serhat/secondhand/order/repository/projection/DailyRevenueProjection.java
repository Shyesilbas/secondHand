package com.serhat.secondhand.order.repository.projection;

import java.math.BigDecimal;
import java.time.LocalDate;

public interface DailyRevenueProjection {
    LocalDate getOrderDate();
    BigDecimal getCurrentRevenue();
    BigDecimal getPreviousRevenue();
}
