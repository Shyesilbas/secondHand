package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminAppealDecisionRequest;
import com.serhat.secondhand.admin.dto.AdminComplaintActionRequest;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.complaint.AppealStatus;
import com.serhat.secondhand.complaint.Complaint;
import com.serhat.secondhand.complaint.ComplaintStatus;
import com.serhat.secondhand.complaint.PenaltyAction;
import com.serhat.secondhand.complaint.application.event.AppealReviewedEvent;
import com.serhat.secondhand.complaint.application.event.AppealSubmittedEvent;
import com.serhat.secondhand.complaint.config.ComplaintModerationProperties;
import com.serhat.secondhand.complaint.queue.ComplaintQueueListener;
import com.serhat.secondhand.complaint.queue.ComplaintReviewQueue;
import com.serhat.secondhand.complaint.repository.ComplaintRepository;
import com.serhat.secondhand.complaint.review.SanctionExecutor;
import com.serhat.secondhand.complaint.review.SanctionPolicy;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import com.serhat.secondhand.complaint.application.event.ComplaintReviewedEvent;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class AdminModerationAppealSlaTest {

    private ComplaintRepository complaintRepository;
    private SanctionExecutor sanctionExecutor;
    private ComplaintReviewQueue complaintReviewQueue;
    private ComplaintModerationProperties properties;
    private ApplicationEventPublisher eventPublisher;
    private AuditLogService auditLogService;
    private AdminTaskService adminTaskService;
    private AdminComplaintService complaintService;
    private AdminAppealService appealService;

    @BeforeEach
    void setUp() {
        complaintRepository = mock(ComplaintRepository.class);
        sanctionExecutor = mock(SanctionExecutor.class);
        complaintReviewQueue = mock(ComplaintReviewQueue.class);
        properties = new ComplaintModerationProperties();
        eventPublisher = mock(ApplicationEventPublisher.class);
        auditLogService = mock(AuditLogService.class);
        adminTaskService = mock(AdminTaskService.class);
        SanctionPolicy policy = new SanctionPolicy(properties);
        AdminTaskQueryService taskQueries = mock(AdminTaskQueryService.class);
        complaintService = new AdminComplaintService(complaintRepository, sanctionExecutor, policy, complaintReviewQueue,
                properties, eventPublisher, auditLogService, adminTaskService, taskQueries,
                mock(AdminAuditTrailService.class), mock(AdminSanctionService.class),
                new AdminSanctionLadderAssembler(complaintRepository, policy, properties));
        appealService = new AdminAppealService(complaintRepository, sanctionExecutor, complaintReviewQueue, properties,
                eventPublisher, auditLogService, adminTaskService, taskQueries);
    }

    @Test
    void appealSubmittedSchedulesInRedisAfterTwoHourAdminWindow() {
        ComplaintQueueListener listener = new ComplaintQueueListener(complaintReviewQueue, properties);
        LocalDateTime submittedAt = LocalDateTime.of(2026, 11, 27, 12, 0);

        listener.onAppealSubmitted(new AppealSubmittedEvent("cmp-1", submittedAt));

        verify(complaintReviewQueue).scheduleAppeal("cmp-1", submittedAt.plusHours(2));
    }

    @Test
    void adminApprovalReversesSanctionRemovesFromRedisAndWritesAuditLog() {
        AdminAccount admin = AdminAccount.builder().id(1L).adminNo("ADM-2026-0001").email("admin@secondhand.local").build();
        User appellant = User.builder().id(42L).email("user@secondhand.local").build();
        Complaint complaint = new Complaint();
        complaint.setId("cmp-99");
        complaint.setComplainedUser(appellant);
        complaint.setPenaltyAction(PenaltyAction.WARNING);
        complaint.setAppealStatus(AppealStatus.PENDING);
        complaint.setAppealSubmittedAt(LocalDateTime.now().minusMinutes(30));

        when(complaintRepository.findByIdWithDetails("cmp-99")).thenReturn(Optional.of(complaint));
        when(sanctionExecutor.reverse(eq(complaint), any(LocalDateTime.class))).thenReturn(true);

        var result = appealService.decideAppeal(
                "cmp-99",
                new AdminAppealDecisionRequest(AppealStatus.APPROVED, "Verified false positive in chat transcript"),
                admin);

        assertThat(result.appealStatus()).isEqualTo(AppealStatus.APPROVED);
        assertThat(result.aiFallbackAt()).isEqualTo(complaint.getAppealSubmittedAt().plusHours(2));
        verify(sanctionExecutor).reverse(eq(complaint), any(LocalDateTime.class));
        verify(adminTaskService).closeAppealTaskByAdmin("cmp-99", admin, "Verified false positive in chat transcript");
        verify(complaintReviewQueue).removeAppeal("cmp-99");
        verify(eventPublisher).publishEvent(any(AppealReviewedEvent.class));
        verify(auditLogService).logAdminAction(
                eq(1L), eq("admin@secondhand.local"), eq("APPEAL_APPROVED"),
                eq("complaint:cmp-99"), eq("Verified false positive in chat transcript"));
    }

    @Test
    void applyNextStepEscalatesToTempBanAtWarningThresholdAndRemovesFromRedis() {
        AdminAccount admin = AdminAccount.builder().id(1L).adminNo("ADM-2026-0001").email("admin@secondhand.local").build();
        User target = User.builder()
                .id(77L)
                .email("repeat@secondhand.local")
                .warningCount(3)
                .lastPenalizedAt(LocalDateTime.now().minusDays(5))
                .build();
        Complaint complaint = new Complaint();
        complaint.setId("cmp-escalate");
        complaint.setComplainedUser(target);
        complaint.setStatus(ComplaintStatus.PENDING);

        when(complaintRepository.findByIdWithDetails("cmp-escalate")).thenReturn(Optional.of(complaint));
        when(complaintRepository.countPenaltiesAgainst(77L, PenaltyAction.TEMP_BAN_7_DAYS)).thenReturn(0L);
        when(complaintRepository.countUpheldAgainst(77L)).thenReturn(3L);
        when(complaintRepository.findHistoryByComplainedUserId(eq(77L), any())).thenReturn(java.util.List.of(complaint));

        var preview = complaintService.getComplaintCase("cmp-escalate").ladder();
        assertThat(preview.recommendedAction()).isEqualTo(PenaltyAction.TEMP_BAN_7_DAYS);
        assertThat(preview.effectiveWarnings()).isEqualTo(3);

        var applied = complaintService.applyNextStep(
                "cmp-escalate",
                new AdminComplaintActionRequest("Tekrarlayan ihlal nedeniyle otomatik katman uygulandı", false),
                admin);

        assertThat(applied.status()).isEqualTo(ComplaintStatus.RESOLVED);
        assertThat(applied.penaltyAction()).isEqualTo(PenaltyAction.TEMP_BAN_7_DAYS);
        verify(sanctionExecutor).apply(eq(complaint), eq(PenaltyAction.TEMP_BAN_7_DAYS), eq(3), any(), any());
        verify(adminTaskService).closeComplaintTaskByAdmin(eq("cmp-escalate"), eq(admin), any());
        verify(adminTaskService).ensureNotHeldByOther(AdminTaskReferences.REF_COMPLAINT, "cmp-escalate", admin);
        verify(complaintReviewQueue).remove("cmp-escalate");
        // Admin decisions notify the parties exactly like Aura decisions.
        ArgumentCaptor<Object> events = ArgumentCaptor.forClass(Object.class);
        verify(eventPublisher).publishEvent(events.capture());
        assertThat(events.getValue()).isInstanceOfSatisfying(ComplaintReviewedEvent.class, e -> {
            assertThat(e.penalty()).isEqualTo(PenaltyAction.TEMP_BAN_7_DAYS);
            assertThat(e.status()).isEqualTo(ComplaintStatus.RESOLVED);
            assertThat(e.complainerPenalty()).isEqualTo(PenaltyAction.NONE);
        });
        verify(auditLogService).logAdminAction(
                eq(1L), eq("admin@secondhand.local"), eq("COMPLAINT_SANCTION_TEMP_BAN_7_DAYS"),
                eq("complaint:cmp-escalate"), any());
    }
}
