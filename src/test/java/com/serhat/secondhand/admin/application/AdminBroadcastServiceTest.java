package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminBroadcastRequest;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.notification.application.NotificationEventPublisher;
import com.serhat.secondhand.notification.dto.NotificationRequest;
import com.serhat.secondhand.notification.entity.enums.NotificationType;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class AdminBroadcastServiceTest {

    @Test
    void sendSystemBroadcastPublishesNotificationAndRecordsAuditLog() {
        NotificationEventPublisher publisher = mock(NotificationEventPublisher.class);
        AuditLogService auditLogService = mock(AuditLogService.class);
        AdminBroadcastService service = new AdminBroadcastService(publisher, auditLogService);
        AdminAccount admin = AdminAccount.builder().id(1L).adminNo("ADM-2026-0001").email("admin@secondhand.local").build();

        service.sendSystemBroadcast(
                new AdminBroadcastRequest("Planlı Bakım", "Gece 03:00'te 10 dk bakım yapılacaktır.", "/fees", "Planlı bakım duyurusu"),
                admin);

        ArgumentCaptor<NotificationRequest> captor = ArgumentCaptor.forClass(NotificationRequest.class);
        verify(publisher).publishBroadcast(captor.capture(), eq("admin-broadcast"), anyString());
        assertThat(captor.getValue().getType()).isEqualTo(NotificationType.SYSTEM_ANNOUNCEMENT);
        assertThat(captor.getValue().getTitle()).isEqualTo("Planlı Bakım");
        assertThat(captor.getValue().getUserId()).isNull();

        verify(auditLogService).logAdminAction(
                eq(1L), eq("admin@secondhand.local"), eq("SYSTEM_BROADCAST"),
                eq("broadcast:Planlı Bakım"), eq("Planlı bakım duyurusu"));
    }
}
