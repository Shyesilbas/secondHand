package com.serhat.secondhand.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AdminCloseTaskRequest(
        @NotBlank(message = "Resolution note is required")
        @Size(max = 1000)
        String resolutionNote
) {
}
