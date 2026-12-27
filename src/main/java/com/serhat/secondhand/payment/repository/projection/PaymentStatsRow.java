package com.serhat.secondhand.payment.repository.projection;

import java.math.BigDecimal;

public record PaymentStatsRow(
        long totalPayments,
        long successfulPayments,
        BigDecimal incomingAmount,
        BigDecimal outgoingAmount,
        BigDecimal escrowAmount
) {
    public static final PaymentStatsRow EMPTY = new PaymentStatsRow(0L, 0L, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO);

    public PaymentStatsRow(Long totalPayments, Long successfulPayments, BigDecimal incomingAmount,
                           BigDecimal outgoingAmount, BigDecimal escrowAmount) {
        this(
                totalPayments != null ? totalPayments : 0L,
                successfulPayments != null ? successfulPayments : 0L,
                incomingAmount != null ? incomingAmount : BigDecimal.ZERO,
                outgoingAmount != null ? outgoingAmount : BigDecimal.ZERO,
                escrowAmount != null ? escrowAmount : BigDecimal.ZERO
        );
    }
}
