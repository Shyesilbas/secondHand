package com.serhat.secondhand.core.outbox;

public record OutboxSummaryDto(
        long paymentPending,
        long paymentFailed,
        long orderPending,
        long orderFailed,
        long escrowPending,
        long escrowFailed
) {
    public long totalPending() {
        return paymentPending + orderPending + escrowPending;
    }

    public long totalFailed() {
        return paymentFailed + orderFailed + escrowFailed;
    }
}
