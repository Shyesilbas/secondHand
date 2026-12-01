package com.serhat.secondhand.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AdminSupportResolveRequest(
        @NotBlank(message = "Response is required")
        @Size(min = 10, max = 2000, message = "Response must be between 10 and 2000 characters")
        String response
) {
}
