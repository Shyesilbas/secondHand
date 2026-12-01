package com.serhat.secondhand.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** {@code reason} stays internal; {@code userMessage} (optional) goes into the "lifted" email. */
public record AdminSanctionLiftRequest(
        @NotBlank(message = "Reason is required")
        @Size(max = 500, message = "Reason must not exceed 500 characters")
        String reason,

        @Size(max = 1000, message = "Message must not exceed 1000 characters")
        String userMessage
) {
}
