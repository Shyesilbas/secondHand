package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminAuditEntryDto;
import com.serhat.secondhand.core.audit.entity.AuditLog;
import com.serhat.secondhand.core.audit.repository.AuditLogRepository;
import com.serhat.secondhand.core.dto.PageRequests;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Reads the admin actions recorded against one record. {@code AuditLogService.logAdminAction} writes
 * {@code ACTION | target=<target> | reason=<reason>}; targets are {@code user:<id>(<email>)},
 * {@code complaint:<id>}, {@code support:<requestNo>}, {@code listing:<id>(<no>)} and {@code task:<taskNo>}.
 */
@Service
@RequiredArgsConstructor
public class AdminAuditTrailService {

    private static final String TARGET_MARK = " | target=";
    private static final String REASON_MARK = " | reason=";
    private static final int DEFAULT_LIMIT = 20;

    private final AuditLogRepository auditLogRepository;

    @Transactional(readOnly = true)
    public List<AdminAuditEntryDto> forUser(Long userId) {
        return find("user:" + userId + "(");
    }

    @Transactional(readOnly = true)
    public List<AdminAuditEntryDto> forComplaint(String complaintId) {
        return find("complaint:" + complaintId + " |");
    }

    @Transactional(readOnly = true)
    public List<AdminAuditEntryDto> forSupportRequest(String requestNo) {
        return find("support:" + requestNo + " |");
    }

    private List<AdminAuditEntryDto> find(String targetPrefix) {
        String pattern = "%" + escapeLike(TARGET_MARK + targetPrefix) + "%";
        return auditLogRepository.findAdminActionsByDetailsLike(pattern, PageRequests.of(0, DEFAULT_LIMIT))
                .map(AdminAuditTrailService::toEntry)
                .getContent();
    }

    static AdminAuditEntryDto toEntry(AuditLog log) {
        String details = log.getDetails() != null ? log.getDetails() : "";
        int targetAt = details.indexOf(TARGET_MARK);
        int reasonAt = details.indexOf(REASON_MARK);
        String action = targetAt >= 0 ? details.substring(0, targetAt) : details;
        String reason = reasonAt >= 0 ? details.substring(reasonAt + REASON_MARK.length()) : null;
        return new AdminAuditEntryDto(log.getId(), log.getUserEmail(), action, reason, log.getCreatedAt());
    }

    private static String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
