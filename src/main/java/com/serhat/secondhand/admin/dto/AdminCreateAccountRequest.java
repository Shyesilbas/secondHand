package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.admin.entity.AdminDepartment;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record AdminCreateAccountRequest(
        @NotBlank(message = "Full name is required")
        @Size(max = 120)
        String fullName,

        @NotBlank(message = "Email is required")
        @Email(message = "Valid email is required")
        @Size(max = 150)
        String email,

        @NotBlank(message = "Password is required")
        @Size(min = 8, max = 128)
        String password,

        @NotNull(message = "Department is required")
        AdminDepartment department,

        @Size(max = 100)
        String title,

        @NotBlank(message = "Reason is required")
        @Size(max = 500)
        String reason
) {
}
