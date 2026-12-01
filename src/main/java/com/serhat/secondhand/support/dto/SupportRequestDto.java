package com.serhat.secondhand.support.dto;

import com.serhat.secondhand.support.entity.SupportCategory;
import com.serhat.secondhand.support.entity.SupportRequestStatus;
import com.serhat.secondhand.support.entity.SupportSubjectType;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** User-facing view of a help request; seller emails are left out of {@link #items()}. */
public record SupportRequestDto(
        Long id,
        String requestNo,
        SupportSubjectType subjectType,
        Long orderId,
        String orderNumber,
        UUID paymentId,
        UUID sanctionId,
        String sanctionNo,
        List<SupportRequestItemDto> items,
        SupportCategory category,
        String message,
        SupportRequestStatus status,
        String adminResponse,
        LocalDateTime createdAt,
        LocalDateTime resolvedAt
) {
}
