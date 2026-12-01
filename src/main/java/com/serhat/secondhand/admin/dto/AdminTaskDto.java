package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.admin.entity.AdminTaskPriority;
import com.serhat.secondhand.admin.entity.AdminTaskStatus;
import com.serhat.secondhand.admin.entity.AdminTaskType;

import java.time.LocalDateTime;

/**
 * {@code manuallyClosable} is false for complaint, appeal and support tasks: they close only through the
 * record's own decision so the record and the task never drift apart.
 */
public record AdminTaskDto(
        Long id,
        String taskNo,
        AdminTaskType taskType,
        AdminTaskStatus status,
        AdminTaskPriority priority,
        String title,
        String description,
        String referenceType,
        String referenceId,
        AdminTaskReferenceDto reference,
        boolean manuallyClosable,
        Long assignedAdminId,
        String assignedAdminNo,
        String assignedAdminName,
        LocalDateTime assignedAt,
        LocalDateTime claimedAt,
        LocalDateTime dueAt,
        LocalDateTime closedAt,
        String resolutionNote,
        LocalDateTime createdAt,
        Long excludedAdminId
) {
}
