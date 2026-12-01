package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.complaint.AppealStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AdminAppealDecisionRequest(
        @NotNull(message = "Appeal decision is required")
        AppealStatus decision,

        @NotBlank(message = "Reason is required")
        @Size(max = 500, message = "Reason must not exceed 500 characters")
        String reason
) {
}
