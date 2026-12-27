package com.serhat.secondhand.core.audit.api;

import com.serhat.secondhand.core.audit.dto.AuditLogDto;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The current user's own security history. */
@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Audit Logs", description = "Audit log management operations")
public class UserAuditLogController {

    private final AuditLogService auditLogService;

    @GetMapping("/audit-logs")
    @Operation(summary = "Get user audit logs", description = "Retrieve paginated audit logs for the authenticated user")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Page<AuditLogDto>> getMyAuditLogs(
            Authentication authentication,
            @PageableDefault(page = 0, size = 10) Pageable pageable) {
        log.info("Getting audit logs with page: {}, size: {}", pageable.getPageNumber(), pageable.getPageSize());
        Page<AuditLogDto> auditLogs = auditLogService.getUserAuditLogs(authentication.getName(), pageable);
        return ResponseEntity.ok(auditLogs);
    }
}
