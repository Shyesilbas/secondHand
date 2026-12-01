package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.admin.entity.AdminTaskStatus;

import java.time.LocalDateTime;

/** Compact task link embedded in complaint and support request views. */
public record AdminTaskRefDto(
        Long id,
        String taskNo,
        AdminTaskStatus status,
        Long assignedAdminId,
        String assignedAdminName,
        LocalDateTime dueAt,
        LocalDateTime claimedAt
) {
}
