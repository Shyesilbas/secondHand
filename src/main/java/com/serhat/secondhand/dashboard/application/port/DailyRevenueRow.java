package com.serhat.secondhand.dashboard.application.port;

import java.math.BigDecimal;
import java.time.LocalDate;

public record DailyRevenueRow(LocalDate date, BigDecimal currentRevenue, BigDecimal previousRevenue) {
}
