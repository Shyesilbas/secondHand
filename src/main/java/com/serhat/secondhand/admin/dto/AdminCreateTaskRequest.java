package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.admin.entity.AdminTaskPriority;
import com.serhat.secondhand.admin.entity.AdminTaskType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public record AdminCreateTaskRequest(
        @NotNull(message = "Task type is required")
        AdminTaskType taskType,

        AdminTaskPriority priority,

        @NotBlank(message = "Title is required")
        @Size(max = 200)
        String title,

        @Size(max = 2000)
        String description,

        LocalDateTime dueAt
) {
}
