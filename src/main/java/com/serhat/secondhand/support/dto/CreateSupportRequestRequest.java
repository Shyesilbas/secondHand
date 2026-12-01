package com.serhat.secondhand.support.dto;

import com.serhat.secondhand.support.entity.SupportCategory;
import com.serhat.secondhand.support.entity.SupportSubjectType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record CreateSupportRequestRequest(
        @NotNull(message = "Subject type is required")
        SupportSubjectType subjectType,

        Long orderId,

        UUID paymentId,

        UUID sanctionId,

        @Size(max = 50, message = "Too many items selected")
        List<Long> orderItemIds,

        @NotNull(message = "Category is required")
        SupportCategory category,

        @NotBlank(message = "Message is required")
        @Size(min = 10, max = 2000, message = "Message must be between 10 and 2000 characters")
        String message
) {
}
