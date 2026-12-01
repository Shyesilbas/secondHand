package com.serhat.secondhand.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** {@code adminId == null} returns an OPEN task to the unassigned pool. */
public record AdminAssignTaskRequest(
        Long adminId,

        @NotBlank(message = "Reason is required")
        @Size(max = 500, message = "Reason must not exceed 500 characters")
        String reason
) {
}
