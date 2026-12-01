package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.support.entity.SupportCategory;
import com.serhat.secondhand.support.entity.SupportRequestStatus;
import com.serhat.secondhand.support.entity.SupportSubjectType;

import java.time.LocalDateTime;
import java.util.UUID;

public record AdminSupportRequestSummaryDto(
        Long id,
        String requestNo,
        SupportSubjectType subjectType,
        Long userId,
        String userEmail,
        String userName,
        Long orderId,
        String orderNumber,
        UUID paymentId,
        SupportCategory category,
        SupportRequestStatus status,
        int itemCount,
        String messagePreview,
        LocalDateTime createdAt,
        LocalDateTime resolvedAt,
        AdminTaskRefDto task
) {
}
