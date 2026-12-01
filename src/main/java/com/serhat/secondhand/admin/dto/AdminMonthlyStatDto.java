package com.serhat.secondhand.admin.dto;

public record AdminMonthlyStatDto(
        String yearMonth,
        long closedCount
) {
}
