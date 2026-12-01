package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.admin.entity.AdminAvailability;
import com.serhat.secondhand.admin.entity.AdminDepartment;
import com.serhat.secondhand.admin.entity.AdminStatus;

import java.time.LocalDateTime;

/**
 * {@code assignedOpenTaskCount}: routed to the admin but not claimed yet; {@code activeTaskCount}: claimed
 * (IN_PROGRESS). Their sum is the load the assignment engine compares with the per-admin limit.
 */
public record AdminProfileDto(
        Long id,
        String adminNo,
        String email,
        String fullName,
        AdminDepartment department,
        String title,
        AdminStatus status,
        AdminAvailability availability,
        LocalDateTime availabilityChangedAt,
        LocalDateTime lastLoginAt,
        LocalDateTime createdAt,
        long assignedOpenTaskCount,
        long activeTaskCount,
        long monthlyClosedTasks,
        long totalClosedTasks,
        Double avgResolutionMinutes
) {
}
