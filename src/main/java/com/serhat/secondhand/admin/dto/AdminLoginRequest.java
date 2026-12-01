package com.serhat.secondhand.admin.dto;

import jakarta.validation.constraints.NotBlank;

public record AdminLoginRequest(
        @NotBlank(message = "Email or Admin No is required")
        String identifier,

        @NotBlank(message = "Password is required")
        String password
) {
}
