package com.serhat.secondhand.core.audit;

import com.serhat.secondhand.core.application.EnumSection;
import com.serhat.secondhand.core.audit.entity.AuditLog;
import com.serhat.secondhand.core.util.EnumOptions;
import org.springframework.stereotype.Component;

import java.util.Map;

/** Audit event types and results. */
@Component
class AuditEnumSection implements EnumSection {

    @Override
    public Map<String, Object> entries() {
        return Map.of(
                "auditEventTypes", EnumOptions.of(
                        AuditLog.AuditEventType.values(), AuditLog.AuditEventType::getDisplayName),
                "auditEventStatuses", EnumOptions.of(
                        AuditLog.AuditEventStatus.values(), AuditLog.AuditEventStatus::getDisplayName));
    }
}
