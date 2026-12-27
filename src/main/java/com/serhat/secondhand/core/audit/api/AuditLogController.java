package com.serhat.secondhand.core.audit.api;

import com.serhat.secondhand.core.audit.dto.AuditLogDto;
import com.serhat.secondhand.core.audit.entity.AuditLog;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;


@RestController
@RequestMapping("/api/v1/admin/audit-logs")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Audit Logs", description = "Audit log management operations")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasRole('ADMIN')")
public class AuditLogController {

    private final AuditLogService auditLogService;

    @GetMapping
    @Operation(summary = "Get recent audit logs", description = "Retrieve most recent paginated audit logs across all users")
    public ResponseEntity<Page<AuditLogDto>> getRecentAuditLogs(
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(auditLogService.getRecentAuditLogs(pageable));
    }

    @GetMapping("/user/{user-email}")
    @Operation(summary = "Get audit logs by user email", description = "Retrieve paginated audit logs for a specific user")
    public ResponseEntity<Page<AuditLogDto>> getAuditLogsByUserEmail(
            @PathVariable("user-email") String userEmail,
            @PageableDefault(size = 10) Pageable pageable) {
        log.info("Fetching audit logs for authenticated user with pagination");
        Page<AuditLogDto> auditLogs = auditLogService.getUserAuditLogs(userEmail, pageable);
        return ResponseEntity.ok(auditLogs);
    }

    @GetMapping("/event-type/{event-type}")
    @Operation(summary = "Get audit logs by event type", description = "Retrieve audit logs filtered by event type")
    public ResponseEntity<Page<AuditLogDto>> getAuditLogsByEventType(
            @PathVariable("event-type") AuditLog.AuditEventType eventType,
            @PageableDefault(size = 20) Pageable pageable) {
        log.info("Fetching audit logs for event type: {}", eventType);
        Page<AuditLogDto> auditLogs = auditLogService.getAuditLogsByEventType(eventType, pageable);
        return ResponseEntity.ok(auditLogs);
    }
}
