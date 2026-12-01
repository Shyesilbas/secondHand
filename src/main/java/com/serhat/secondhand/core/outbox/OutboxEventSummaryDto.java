package com.serhat.secondhand.core.outbox;

import com.serhat.secondhand.payment.outbox.OutboxStatus;

import java.time.LocalDateTime;
import java.util.UUID;

public record OutboxEventSummaryDto(
        UUID id,
        OutboxType outboxType,
        String eventType,
        String aggregateType,
        String aggregateId,
        OutboxStatus status,
        Integer attemptCount,
        Integer maxAttempts,
        String lastError,
        LocalDateTime nextAttemptAt,
        LocalDateTime processedAt,
        LocalDateTime createdAt
) {
}
