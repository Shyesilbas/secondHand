package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminBroadcastRequest;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.notification.application.NotificationEventPublisher;
import com.serhat.secondhand.notification.dto.NotificationRequest;
import com.serhat.secondhand.notification.entity.enums.NotificationType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminBroadcastService {

    private final NotificationEventPublisher notificationEventPublisher;
    private final AuditLogService auditLogService;

    @Transactional
    public void sendSystemBroadcast(AdminBroadcastRequest request, AdminAccount admin) {
        String title = request.title().trim();
        String message = request.message().trim();
        String actionUrl = (request.actionUrl() != null && !request.actionUrl().isBlank())
                ? request.actionUrl().trim()
                : null;
        String reason = request.reason().trim();

        NotificationRequest notificationRequest = NotificationRequest.of(
                null,
                NotificationType.SYSTEM_ANNOUNCEMENT,
                title,
                message,
                actionUrl,
                null
        );

        notificationEventPublisher.publishBroadcast(
                notificationRequest,
                "admin-broadcast",
                "admin-broadcast-" + UUID.randomUUID()
        );

        auditLogService.logAdminAction(
                admin.getId(),
                admin.getEmail(),
                "SYSTEM_BROADCAST",
                "broadcast:" + title,
                reason
        );
    }
}
