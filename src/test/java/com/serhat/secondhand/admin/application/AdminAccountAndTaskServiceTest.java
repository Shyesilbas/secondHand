package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminAccountStatusRequest;
import com.serhat.secondhand.admin.dto.AdminCreateAccountRequest;
import com.serhat.secondhand.admin.dto.AdminMonthlyStatDto;
import com.serhat.secondhand.admin.dto.AdminProfileDto;
import com.serhat.secondhand.admin.dto.AdminTaskDto;
import com.serhat.secondhand.admin.entity.*;
import com.serhat.secondhand.admin.repository.AdminAccountRepository;
import com.serhat.secondhand.admin.repository.AdminTaskRepository;
import com.serhat.secondhand.admin.repository.AdminTokenRepository;
import com.serhat.secondhand.auth.application.AccessRevocationService;
import com.serhat.secondhand.auth.domain.entity.enums.TokenStatus;
import com.serhat.secondhand.complaint.queue.ComplaintReviewQueue;
import com.serhat.secondhand.complaint.repository.ComplaintRepository;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.support.repository.SupportRequestRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.time.Year;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class AdminAccountAndTaskServiceTest {

    private AdminAccountRepository adminAccountRepository;
    private AdminTaskRepository adminTaskRepository;
    private AdminTokenRepository adminTokenRepository;
    private PasswordEncoder passwordEncoder;
    private AccessRevocationService accessRevocationService;
    private AuditLogService auditLogService;
    private ComplaintRepository complaintRepository;
    private ComplaintReviewQueue complaintReviewQueue;
    private SupportRequestRepository supportRequestRepository;
    private AdminTaskAssignmentService assignmentService;

    private AdminAccountService adminAccountService;
    private AdminTaskService adminTaskService;
    private AdminTaskCreationService adminTaskCreationService;

    @BeforeEach
    void setUp() {
        adminAccountRepository = mock(AdminAccountRepository.class);
        adminTaskRepository = mock(AdminTaskRepository.class);
        adminTokenRepository = mock(AdminTokenRepository.class);
        passwordEncoder = mock(PasswordEncoder.class);
        accessRevocationService = mock(AccessRevocationService.class);
        auditLogService = mock(AuditLogService.class);
        complaintRepository = mock(ComplaintRepository.class);
        complaintReviewQueue = mock(ComplaintReviewQueue.class);
        supportRequestRepository = mock(SupportRequestRepository.class);
        assignmentService = mock(AdminTaskAssignmentService.class);

        adminAccountService = new AdminAccountService(
                adminAccountRepository,
                adminTaskRepository,
                adminTokenRepository,
                passwordEncoder,
                accessRevocationService,
                auditLogService,
                assignmentService
        );
        AdminTaskDtoAssembler dtoAssembler = new AdminTaskDtoAssembler(
                complaintRepository, supportRequestRepository,
                mock(com.serhat.secondhand.user.domain.repository.UserSanctionRepository.class));
        adminTaskCreationService = new AdminTaskCreationService(
                adminTaskRepository, assignmentService,
                new AdminTaskQueryService(adminTaskRepository, dtoAssembler), dtoAssembler, auditLogService);
        adminTaskService = new AdminTaskService(
                adminTaskRepository,
                adminAccountRepository,
                auditLogService,
                complaintRepository,
                complaintReviewQueue,
                supportRequestRepository,
                assignmentService,
                dtoAssembler
        );
    }

    @Test
    void createAccountGeneratesDeterministicAdminNoAndWritesAuditLog() {
        AdminAccount creator = AdminAccount.builder()
                .id(1L)
                .adminNo("ADM-2026-0001")
                .email("root@secondhand.local")
                .fullName("Root Admin")
                .department(AdminDepartment.OPERATIONS)
                .status(AdminStatus.ACTIVE)
                .build();

        when(adminAccountRepository.existsByEmailIgnoreCase("mod@secondhand.local")).thenReturn(false);
        when(adminAccountRepository.nextAdminNoSequence()).thenReturn(7L);
        when(passwordEncoder.encode("StrongPass123!")).thenReturn("$2a$encoded");

        AdminProfileDto created = adminAccountService.createAccount(
                new AdminCreateAccountRequest(
                        "Ayşe Demir",
                        "mod@secondhand.local",
                        "StrongPass123!",
                        AdminDepartment.TRUST_SAFETY,
                        "Senior Moderator",
                        "Yeni moderasyon uzmanı eklendi"
                ),
                creator
        );

        String expectedNo = String.format("ADM-%d-0007", Year.now().getValue());
        assertThat(created.adminNo()).isEqualTo(expectedNo);
        assertThat(created.email()).isEqualTo("mod@secondhand.local");
        assertThat(created.department()).isEqualTo(AdminDepartment.TRUST_SAFETY);
        verify(adminAccountRepository).save(any(AdminAccount.class));
        verify(auditLogService).logAdminAction(
                eq(1L), eq("root@secondhand.local"), eq("ADMIN_ACCOUNT_CREATED"),
                eq("admin:" + expectedNo + "(mod@secondhand.local)"),
                eq("Yeni moderasyon uzmanı eklendi"));
    }

    @Test
    void suspendAdminRevokesTokensAndRejectsSelfSuspend() {
        AdminAccount actor = AdminAccount.builder().id(1L).adminNo("ADM-2026-0001").email("root@secondhand.local").build();
        AdminAccount target = AdminAccount.builder().id(2L).adminNo("ADM-2026-0002").email("mod@secondhand.local").status(AdminStatus.ACTIVE).build();

        assertThatThrownBy(() -> adminAccountService.updateStatus(
                1L, new AdminAccountStatusRequest(AdminStatus.SUSPENDED, "Self test"), actor))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("own admin account");

        when(adminAccountRepository.findById(2L)).thenReturn(Optional.of(target));

        AdminProfileDto updated = adminAccountService.updateStatus(
                2L, new AdminAccountStatusRequest(AdminStatus.SUSPENDED, "Görevden ayrıldı"), actor);

        assertThat(updated.status()).isEqualTo(AdminStatus.SUSPENDED);
        verify(adminTokenRepository).revokeAllForAdmin(2L, TokenStatus.ACTIVE, TokenStatus.REVOKED);
        verify(accessRevocationService).revokeAllAdminAccess(2L);
        assertThat(target.getAvailability()).isEqualTo(AdminAvailability.AWAY);
        verify(assignmentService).releaseAndRedistribute(2L);
    }

    @Test
    void monthlyClosedStatsAggregatesSixMonths() {
        when(adminAccountRepository.existsById(1L)).thenReturn(true);
        LocalDateTime now = LocalDateTime.now();
        AdminTask t1 = AdminTask.builder().id(1L).status(AdminTaskStatus.CLOSED).closedAt(now).build();
        AdminTask t2 = AdminTask.builder().id(2L).status(AdminTaskStatus.CLOSED).closedAt(now.minusMonths(1)).build();
        when(adminTaskRepository.findClosedSince(eq(1L), eq(AdminTaskStatus.CLOSED), any(LocalDateTime.class)))
                .thenReturn(List.of(t1, t2));

        List<AdminMonthlyStatDto> stats = adminAccountService.getMonthlyClosedStats(1L);

        assertThat(stats).hasSize(6);
        assertThat(stats.get(5).closedCount()).isEqualTo(1L);
        assertThat(stats.get(4).closedCount()).isEqualTo(1L);
    }

    @Test
    void claimAndCloseManualTaskLifecycleAndAppealExpiry() {
        AdminAccount admin = AdminAccount.builder()
                .id(1L).adminNo("ADM-2026-0001").fullName("Root Admin").email("root@secondhand.local").build();
        AdminTask openTask = AdminTask.builder()
                .id(10L)
                .taskNo("TSK-2026-0010")
                .taskType(AdminTaskType.GENERAL)
                .status(AdminTaskStatus.OPEN)
                .priority(AdminTaskPriority.NORMAL)
                .title("Kargo firmasi ile mutabakat")
                .build();

        when(adminTaskRepository.findById(10L)).thenReturn(Optional.of(openTask));
        when(adminAccountRepository.getReferenceById(1L)).thenReturn(admin);
        stubAtomicClaim(openTask, admin);

        AdminTaskDto claimed = adminTaskService.claimTask(10L, admin);
        assertThat(claimed.status()).isEqualTo(AdminTaskStatus.IN_PROGRESS);
        assertThat(claimed.assignedAdminNo()).isEqualTo("ADM-2026-0001");
        assertThat(claimed.manuallyClosable()).isTrue();

        AdminTaskDto closed = adminTaskService.closeTask(10L, "Mutabakat tamamlandi", admin);
        assertThat(closed.status()).isEqualTo(AdminTaskStatus.CLOSED);
        assertThat(closed.resolutionNote()).isEqualTo("Mutabakat tamamlandi");
        verify(assignmentService).distributeOpenPool();

        AdminTask expiredTask = AdminTask.builder()
                .id(11L).taskNo("TSK-2026-0011").status(AdminTaskStatus.OPEN)
                .referenceType(AdminTaskReferences.REF_APPEAL).referenceId("cmp-2").build();
        when(adminTaskRepository.findFirstByReferenceTypeAndReferenceIdAndStatusIn(
                eq(AdminTaskReferences.REF_APPEAL), eq("cmp-2"), any()))
                .thenReturn(Optional.of(expiredTask));

        adminTaskService.expireAppealTaskToAi("cmp-2");
        assertThat(expiredTask.getStatus()).isEqualTo(AdminTaskStatus.EXPIRED_TO_AI);
        assertThat(expiredTask.getClosedAt()).isNotNull();
    }

    @Test
    void recordBackedTaskCannotBeClosedWithoutItsDecision() {
        AdminAccount admin = AdminAccount.builder().id(1L).adminNo("ADM-2026-0001").email("root@secondhand.local").build();
        for (String ref : List.of(AdminTaskReferences.REF_APPEAL, AdminTaskReferences.REF_COMPLAINT, AdminTaskReferences.REF_SUPPORT)) {
            AdminTask task = AdminTask.builder()
                    .id(30L).taskNo("TSK-2026-0030").status(AdminTaskStatus.IN_PROGRESS)
                    .assignedAdmin(admin).referenceType(ref).referenceId("1").build();
            when(adminTaskRepository.findById(30L)).thenReturn(Optional.of(task));

            assertThatThrownBy(() -> adminTaskService.closeTask(30L, "Kapatildi", admin))
                    .isInstanceOf(BusinessException.class)
                    .extracting("errorCode").isEqualTo(AdminErrorCodes.ADMIN_TASK_REQUIRES_DOMAIN_ACTION.getCode());
            assertThat(task.getStatus()).isEqualTo(AdminTaskStatus.IN_PROGRESS);
        }
        verify(adminTaskRepository, never()).save(any());
    }

    @Test
    void requesterOfASanctionApprovalCanNeitherClaimNorReceiveIt() {
        AdminAccount requester = AdminAccount.builder().id(5L).adminNo("ADM-2026-0005").fullName("Req").build();
        AdminTask approval = AdminTask.builder()
                .id(50L).taskNo("TSK-2026-0050").status(AdminTaskStatus.OPEN).excludedAdminId(5L)
                .taskType(AdminTaskType.SANCTION_APPROVAL).priority(AdminTaskPriority.HIGH).title("Onay")
                .referenceType(AdminTaskReferences.REF_SANCTION_APPROVAL).build();
        when(adminTaskRepository.findById(50L)).thenReturn(Optional.of(approval));
        when(adminAccountRepository.findById(5L)).thenReturn(Optional.of(
                AdminAccount.builder().id(5L).status(com.serhat.secondhand.admin.entity.AdminStatus.ACTIVE).build()));

        assertThatThrownBy(() -> adminTaskService.claimTask(50L, requester))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(AdminErrorCodes.ADMIN_TASK_EXCLUDED.getCode());
        assertThatThrownBy(() -> adminTaskService.assignTask(50L,
                new com.serhat.secondhand.admin.dto.AdminAssignTaskRequest(5L, "Devir"), requester))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(AdminErrorCodes.ADMIN_TASK_EXCLUDED.getCode());
        verify(adminTaskRepository, never()).claimIfOpen(any(), any(), any());
        verify(adminTaskRepository, never()).save(any());
    }

    @Test
    void taskRoutedToAnotherAdminCannotBeClaimedOrDecidedByOthers() {
        AdminAccount owner = AdminAccount.builder().id(1L).adminNo("ADM-2026-0001").fullName("Owner").build();
        AdminAccount other = AdminAccount.builder().id(2L).adminNo("ADM-2026-0002").fullName("Other").build();
        AdminTask routed = AdminTask.builder()
                .id(40L).taskNo("TSK-2026-0040").status(AdminTaskStatus.OPEN).assignedAdmin(owner)
                .taskType(AdminTaskType.GENERAL).priority(AdminTaskPriority.NORMAL).title("Rutin").build();
        when(adminTaskRepository.findById(40L)).thenReturn(Optional.of(routed));

        assertThatThrownBy(() -> adminTaskService.claimTask(40L, other))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(AdminErrorCodes.ADMIN_TASK_ASSIGNED_TO_OTHER.getCode());
        verify(adminTaskRepository, never()).claimIfOpen(any(), any(), any());

        AdminTask claimedComplaint = AdminTask.builder()
                .id(41L).status(AdminTaskStatus.IN_PROGRESS).assignedAdmin(owner)
                .referenceType(AdminTaskReferences.REF_COMPLAINT).referenceId("cmp-7").build();
        when(adminTaskRepository.findFirstByReferenceTypeAndReferenceIdAndStatusIn(
                eq(AdminTaskReferences.REF_COMPLAINT), eq("cmp-7"), eq(List.of(AdminTaskStatus.IN_PROGRESS))))
                .thenReturn(Optional.of(claimedComplaint));

        assertThatThrownBy(() -> adminTaskService.ensureNotHeldByOther(AdminTaskReferences.REF_COMPLAINT, "cmp-7", other))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(AdminErrorCodes.ADMIN_TASK_ASSIGNED_TO_OTHER.getCode());
        adminTaskService.ensureNotHeldByOther(AdminTaskReferences.REF_COMPLAINT, "cmp-7", owner);
    }

    @Test
    void goingAwayReturnsRoutedTasksAndAvailablePullsThePool() {
        AdminAccount admin = AdminAccount.builder().id(5L).adminNo("ADM-2026-0005")
                .availability(AdminAvailability.AVAILABLE).status(AdminStatus.ACTIVE).build();
        when(adminAccountRepository.findById(5L)).thenReturn(Optional.of(admin));

        AdminProfileDto away = adminAccountService.updateAvailability(5L, AdminAvailability.AWAY);
        assertThat(away.availability()).isEqualTo(AdminAvailability.AWAY);
        verify(assignmentService).releaseAndRedistribute(5L);

        adminAccountService.updateAvailability(5L, AdminAvailability.ON_TASK);
        verify(assignmentService, never()).distributeOpenPool();

        adminAccountService.updateAvailability(5L, AdminAvailability.AVAILABLE);
        verify(assignmentService).distributeOpenPool();
    }

    @Test
    void accountListReadsEveryAdminsMetricsFromOneGroupedQuery() {
        AdminAccount first = AdminAccount.builder().id(1L).adminNo("ADM-2026-0001").status(AdminStatus.ACTIVE).build();
        AdminAccount second = AdminAccount.builder().id(2L).adminNo("ADM-2026-0002").status(AdminStatus.ACTIVE).build();
        when(adminAccountRepository.findAll(any(org.springframework.data.domain.Sort.class)))
                .thenReturn(List.of(first, second));
        com.serhat.secondhand.admin.repository.projection.AdminTaskMetricsProjection row = mock(
                com.serhat.secondhand.admin.repository.projection.AdminTaskMetricsProjection.class);
        when(row.getAdminId()).thenReturn(1L);
        when(row.getAssignedOpen()).thenReturn(2L);
        when(row.getActiveTasks()).thenReturn(1L);
        when(row.getMonthlyClosed()).thenReturn(4L);
        when(row.getTotalClosed()).thenReturn(9L);
        when(row.getAvgMinutes()).thenReturn(new java.math.BigDecimal("12.345"));
        when(adminTaskRepository.metricsByAdmin(eq(List.of(1L, 2L)), any(LocalDateTime.class))).thenReturn(List.of(row));

        List<AdminProfileDto> profiles = adminAccountService.listAccounts();

        assertThat(profiles).hasSize(2);
        AdminProfileDto busy = profiles.get(0);
        assertThat(List.of(busy.assignedOpenTaskCount(), busy.activeTaskCount(), busy.monthlyClosedTasks(), busy.totalClosedTasks()))
                .containsExactly(2L, 1L, 4L, 9L);
        assertThat(busy.avgResolutionMinutes()).isEqualTo(12.3);
        assertThat(profiles.get(1).totalClosedTasks()).isZero();
        assertThat(profiles.get(1).avgResolutionMinutes()).isNull();
        verify(adminTaskRepository, times(1)).metricsByAdmin(any(), any());
    }

    @Test
    void overdueSupportTaskIsEscalatedOnceAndAnUnclaimedOneGoesBackToThePool() {
        LocalDateTime now = LocalDateTime.of(2026, 11, 28, 12, 0);
        AdminAccount idle = AdminAccount.builder().id(4L).adminNo("ADM-2026-0004").build();
        AdminTask routed = AdminTask.builder().id(30L).taskNo("TSK-2026-0030").status(AdminTaskStatus.OPEN)
                .priority(AdminTaskPriority.NORMAL).referenceType(AdminTaskReferences.REF_SUPPORT).referenceId("7")
                .assignedAdmin(idle).assignedAt(now.minusDays(1)).dueAt(now.minusHours(1)).build();
        AdminTask claimed = AdminTask.builder().id(31L).taskNo("TSK-2026-0031").status(AdminTaskStatus.IN_PROGRESS)
                .priority(AdminTaskPriority.NORMAL).referenceType(AdminTaskReferences.REF_SUPPORT).referenceId("8")
                .assignedAdmin(idle).dueAt(now.minusHours(2)).build();
        when(adminTaskRepository.findOverdueNotEscalated(eq(AdminTaskReferences.REF_SUPPORT), any(), eq(now),
                eq(AdminTaskPriority.URGENT), any())).thenReturn(List.of(routed, claimed));

        assertThat(adminTaskService.escalateOverdueSupportTasks(now)).isEqualTo(2);

        assertThat(routed.getPriority()).isEqualTo(AdminTaskPriority.URGENT);
        assertThat(routed.getAssignedAdmin()).isNull();
        assertThat(claimed.getPriority()).isEqualTo(AdminTaskPriority.URGENT);
        assertThat(claimed.getAssignedAdmin()).isEqualTo(idle);
        verify(assignmentService).distributeOpenPool();
    }

    @Test
    void transferringAClaimedSupportTaskMovesTheRequestToTheNewHandler() {
        AdminAccount actor = AdminAccount.builder().id(1L).email("lead@secondhand.local").build();
        AdminAccount next = AdminAccount.builder().id(2L).adminNo("ADM-2026-0002").status(AdminStatus.ACTIVE).build();
        AdminTask task = AdminTask.builder().id(40L).taskNo("TSK-2026-0040").status(AdminTaskStatus.IN_PROGRESS)
                .priority(AdminTaskPriority.NORMAL).referenceType(AdminTaskReferences.REF_SUPPORT).referenceId("9")
                .assignedAdmin(actor).build();
        when(adminTaskRepository.findById(40L)).thenReturn(Optional.of(task));
        when(adminAccountRepository.findById(2L)).thenReturn(Optional.of(next));

        adminTaskService.assignTask(40L, new com.serhat.secondhand.admin.dto.AdminAssignTaskRequest(2L, "Vardiya devri"), actor);

        verify(supportRequestRepository).reassignHandler(eq(9L), eq(next), any(LocalDateTime.class));
        assertThat(task.getAssignedAdmin()).isEqualTo(next);
    }

    private void stubAtomicClaim(AdminTask task, AdminAccount admin) {
        when(adminTaskRepository.claimIfOpen(eq(task.getId()), eq(admin), any(LocalDateTime.class))).thenAnswer(inv -> {
            task.setStatus(AdminTaskStatus.IN_PROGRESS);
            task.setAssignedAdmin(admin);
            task.setClaimedAt(inv.getArgument(2));
            return 1;
        });
    }

    @Test
    void complaintTaskClaimPullsComplaintOutOfRedisQueueAndPreventsAiTakeover() {
        AdminAccount admin = AdminAccount.builder()
                .id(2L).adminNo("ADM-2026-0002").fullName("Mod Admin").email("mod@secondhand.local").build();
        AdminTask complaintTask = AdminTask.builder()
                .id(20L)
                .taskNo("TSK-2026-0020")
                .taskType(AdminTaskType.COMPLAINT_REVIEW)
                .status(AdminTaskStatus.OPEN)
                .priority(AdminTaskPriority.HIGH)
                .title("Şikayet: Hakaret")
                .referenceType(AdminTaskReferences.REF_COMPLAINT)
                .referenceId("cmp-500")
                .dueAt(LocalDateTime.now().plusHours(2))
                .build();

        when(adminTaskRepository.findById(20L)).thenReturn(Optional.of(complaintTask));
        when(adminAccountRepository.getReferenceById(2L)).thenReturn(admin);
        stubAtomicClaim(complaintTask, admin);

        AdminTaskDto claimed = adminTaskService.claimTask(20L, admin);

        assertThat(claimed.status()).isEqualTo(AdminTaskStatus.IN_PROGRESS);
        verify(complaintRepository).claimForReview(eq("cmp-500"), any(LocalDateTime.class));
        verify(complaintReviewQueue).remove("cmp-500");
    }
}
