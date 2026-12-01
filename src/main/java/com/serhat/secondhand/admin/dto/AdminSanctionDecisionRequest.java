package com.serhat.secondhand.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** The second admin's note when approving or rejecting a pending account block. Stays internal. */
public record AdminSanctionDecisionRequest(
        @NotBlank(message = "A decision note is required")
        @Size(max = 2000, message = "Note must not exceed 2000 characters")
        String note
) {
}
