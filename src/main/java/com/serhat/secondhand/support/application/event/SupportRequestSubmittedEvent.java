package com.serhat.secondhand.support.application.event;

import com.serhat.secondhand.support.entity.SupportCategory;

import java.time.LocalDateTime;

/** Published inside the create transaction; the admin module opens and routes a task after commit. */
public record SupportRequestSubmittedEvent(
        Long requestId,
        String requestNo,
        Long userId,
        String subjectLabel,
        SupportCategory category,
        LocalDateTime createdAt
) {
}
