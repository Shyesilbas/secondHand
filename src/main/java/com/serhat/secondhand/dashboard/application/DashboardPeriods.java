package com.serhat.secondhand.dashboard.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import java.util.function.Function;

/** Comparison of a dashboard period with the one before it. */
final class DashboardPeriods {

    private DashboardPeriods() {
    }

    /** The previous period has the same length in days and ends where this one starts. */
    static LocalDateTime previousStart(LocalDateTime startDate, LocalDateTime endDate) {
        return startDate.minusDays(ChronoUnit.DAYS.between(startDate, endDate));
    }

    /** Sum of one amount field; null values count as nothing. */
    static <T> BigDecimal sum(List<T> rows, Function<T, BigDecimal> extractor) {
        return rows.stream()
                .map(extractor)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** Change against the previous period in percent; a start from zero counts as 100. */
    static BigDecimal growthPercent(BigDecimal previous, BigDecimal current) {
        if (previous == null || previous.compareTo(BigDecimal.ZERO) == 0) {
            return current.compareTo(BigDecimal.ZERO) > 0 ? BigDecimal.valueOf(100) : BigDecimal.ZERO;
        }
        return current.subtract(previous)
                .divide(previous, 4, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(100))
                .setScale(2, RoundingMode.HALF_UP);
    }
}
