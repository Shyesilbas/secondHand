package com.serhat.secondhand.admin.dto;

import java.time.LocalDateTime;

/** One admin action on a record, parsed from the {@code ACTION | target=... | reason=...} audit detail. */
public record AdminAuditEntryDto(
        Long id,
        String adminEmail,
        String action,
        String reason,
        LocalDateTime createdAt
) {
}
