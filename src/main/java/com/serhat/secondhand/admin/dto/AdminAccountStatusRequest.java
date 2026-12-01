package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.admin.entity.AdminStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AdminAccountStatusRequest(
        @NotNull(message = "Status is required")
        AdminStatus status,

        @NotBlank(message = "Reason is required")
        @Size(max = 500)
        String reason
) {
}
