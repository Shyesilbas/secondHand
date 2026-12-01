package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.config.AdminAssignmentProperties;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.repository.AdminAccountRepository;
import com.serhat.secondhand.admin.repository.AdminTaskRepository;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.support.application.event.SupportRequestResolvedEvent;
import com.serhat.secondhand.support.entity.SupportRequest;
import com.serhat.secondhand.support.entity.SupportRequestStatus;
import com.serhat.secondhand.support.mapper.SupportRequestMapper;
import com.serhat.secondhand.support.repository.SupportRequestRepository;
import com.serhat.secondhand.support.util.SupportErrorCodes;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AdminSupportServiceResolveTest {

    private SupportRequestRepository supportRequestRepository;
    private AdminTaskService adminTaskService;
    private AuditLogService auditLogService;
    private ApplicationEventPublisher eventPublisher;
    private AdminSupportService service;
    private final AdminAccount admin = AdminAccount.builder().id(3L).email("ops@secondhand.local").fullName("Ops").build();

    @BeforeEach
    void setUp() {
        supportRequestRepository = mock(SupportRequestRepository.class);
        adminTaskService = mock(AdminTaskService.class);
        auditLogService = mock(AuditLogService.class);
        eventPublisher = mock(ApplicationEventPublisher.class);
        AdminAccountRepository accountRepository = mock(AdminAccountRepository.class);
        when(accountRepository.getReferenceById(3L)).thenReturn(admin);
        // getDetail is re-run after resolve; spying keeps the test on the decision itself.
        service = spy(new AdminSupportService(supportRequestRepository, mock(SupportRequestMapper.class),
                mock(AdminTaskRepository.class), accountRepository, adminTaskService,
                new AdminAssignmentProperties(), auditLogService, eventPublisher, mock(AdminSanctionService.class)));
        doReturn(null).when(service).getDetail(anyLong());
    }

    @Test
    void resolvingAnswersRequestClosesTaskAuditsAndNotifies() {
        SupportRequest request = SupportRequest.builder().id(8L).requestNo("SUP-2026-0008")
                .user(User.builder().id(1L).build()).status(SupportRequestStatus.IN_PROGRESS).build();
        when(supportRequestRepository.findByIdWithDetails(8L)).thenReturn(Optional.of(request));
        when(supportRequestRepository.resolveIfOpen(eq(8L), anyString(), eq(admin), any())).thenReturn(1);

        service.resolve(8L, "  Kargo firmasiyla gorustuk, paket yarin teslim edilecek.  ", admin);

        verify(supportRequestRepository).resolveIfOpen(eq(8L),
                eq("Kargo firmasiyla gorustuk, paket yarin teslim edilecek."), eq(admin), any());
        verify(adminTaskService).ensureNotHeldByOther(AdminTaskService.REF_SUPPORT, "8", admin);
        verify(adminTaskService).closeSupportTaskByAdmin(eq(8L), eq(admin), anyString());
        verify(auditLogService).logAdminAction(eq(3L), eq("ops@secondhand.local"), eq("SUPPORT_REQUEST_RESOLVED"),
                eq("support:SUP-2026-0008"), anyString());
        verify(eventPublisher).publishEvent(new SupportRequestResolvedEvent(8L, "SUP-2026-0008", 1L));
    }

    @Test
    void resolvedRequestCannotBeAnsweredTwice() {
        SupportRequest request = SupportRequest.builder().id(9L).requestNo("SUP-2026-0009")
                .user(User.builder().id(1L).build()).status(SupportRequestStatus.RESOLVED).build();
        when(supportRequestRepository.findByIdWithDetails(9L)).thenReturn(Optional.of(request));

        assertThatThrownBy(() -> service.resolve(9L, "Tekrar cevap veriliyor burada", admin))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(SupportErrorCodes.SUPPORT_REQUEST_ALREADY_RESOLVED.getCode());
        verify(adminTaskService, never()).closeSupportTaskByAdmin(any(), any(), any());
        verifyNoInteractions(eventPublisher);
    }

    @Test
    void secondAdminAnsweringAtTheSameTimeLosesInsteadOfOverwriting() {
        // Both admins loaded the request while it was still open; the other admin's answer committed first.
        SupportRequest request = SupportRequest.builder().id(10L).requestNo("SUP-2026-0010")
                .user(User.builder().id(1L).build()).status(SupportRequestStatus.OPEN).build();
        when(supportRequestRepository.findByIdWithDetails(10L)).thenReturn(Optional.of(request));
        when(supportRequestRepository.resolveIfOpen(eq(10L), anyString(), eq(admin), any())).thenReturn(0);

        assertThatThrownBy(() -> service.resolve(10L, "Ikinci yanit ayni anda gonderildi", admin))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(SupportErrorCodes.SUPPORT_REQUEST_ALREADY_RESOLVED.getCode());
        verify(adminTaskService, never()).closeSupportTaskByAdmin(any(), any(), any());
        verifyNoInteractions(eventPublisher, auditLogService);
    }

    @Test
    void subjectLabelCoversSanctionAppealsWithoutOrderOrPayment() {
        var sanction = com.serhat.secondhand.user.domain.entity.UserSanction.builder().sanctionNo("SNC-2026-0004").build();
        SupportRequest appeal = SupportRequest.builder().id(11L).requestNo("SUP-2026-0011").sanction(sanction).build();
        SupportRequest bare = SupportRequest.builder().id(12L).requestNo("SUP-2026-0012").build();

        assertThat(AdminSupportService.subjectLabel(appeal)).isEqualTo("sanction:SNC-2026-0004");
        assertThat(AdminSupportService.subjectLabel(bare)).isEqualTo("SUP-2026-0012");
    }
}
