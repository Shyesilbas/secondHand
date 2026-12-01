package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.admin.entity.AdminAvailability;
import jakarta.validation.constraints.NotNull;

public record AdminAvailabilityRequest(
        @NotNull(message = "Availability is required")
        AdminAvailability availability
) {
}
