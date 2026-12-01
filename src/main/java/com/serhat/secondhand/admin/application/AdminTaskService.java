package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminAssignTaskRequest;
import com.serhat.secondhand.admin.dto.AdminCreateTaskRequest;
import com.serhat.secondhand.admin.dto.AdminTaskDto;
import com.serhat.secondhand.admin.dto.AdminTaskRefDto;
import com.serhat.secondhand.admin.dto.AdminTaskReferenceDto;
import com.serhat.secondhand.admin.entity.*;
import com.serhat.secondhand.admin.repository.AdminAccountRepository;
import com.serhat.secondhand.admin.repository.AdminTaskRepository;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.complaint.Complaint;
import com.serhat.secondhand.complaint.queue.ComplaintReviewQueue;
import com.serhat.secondhand.complaint.repository.ComplaintRepository;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.dto.PageRequests;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.support.entity.SupportRequest;
import com.serhat.secondhand.support.repository.SupportRequestRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDateTime;
import java.time.Year;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Admin task queue: creation, routing hooks, claim, reassignment and closing.
 * <p>
 * Tasks that mirror a record ({@link #DOMAIN_REFERENCES}) close only through that record's decision
 * ({@code AdminModerationService}, {@code AdminSupportService}); the generic close endpoint rejects them so a
 * task can never be CLOSED while its complaint, appeal or support request is still open.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AdminTaskService {

    public static final String REF_APPEAL = "COMPLAINT_APPEAL";
    public static final String REF_COMPLAINT = "COMPLAINT";
    public static final String REF_SUPPORT = "SUPPORT_REQUEST";
    public static final String REF_SANCTION_APPROVAL = "SANCTION_APPROVAL";
    public static final Set<String> DOMAIN_REFERENCES =
            Set.of(REF_APPEAL, REF_COMPLAINT, REF_SUPPORT, REF_SANCTION_APPROVAL);

    private static final int ESCALATION_BATCH = 100;
    private static final List<AdminTaskStatus> UNCLOSED = List.of(AdminTaskStatus.OPEN, AdminTaskStatus.IN_PROGRESS);

    /**
     * Work-queue order: unclosed tasks first, among them the highest priority, then the nearest due time (no due
     * time last), then the oldest. Closed tasks follow, most recently closed first.
     */
    static final String WORK_QUEUE_ORDER = " ORDER BY CASE WHEN t.status IN :unclosed THEN 0 ELSE 1 END, "
            + "CASE WHEN t.status NOT IN :unclosed THEN 0 WHEN t.priority = :pUrgent THEN 0 "
            + "WHEN t.priority = :pHigh THEN 1 WHEN t.priority = :pNormal THEN 2 ELSE 3 END, "
            + "CASE WHEN t.status IN :unclosed THEN t.dueAt ELSE NULL END ASC NULLS LAST, "
            + "t.closedAt DESC NULLS LAST, t.createdAt ASC";

    private final AdminTaskRepository adminTaskRepository;
    private final AdminAccountRepository adminAccountRepository;
    private final AuditLogService auditLogService;
    private final ComplaintRepository complaintRepository;
    private final ComplaintReviewQueue complaintReviewQueue;
    private final SupportRequestRepository supportRequestRepository;
    private final AdminTaskAssignmentService assignmentService;
    private final UserSanctionRepository sanctionRepository;

    @PersistenceContext
    private EntityManager entityManager;

    /** {@code openOnly} keeps OPEN and IN_PROGRESS tasks and is ignored when a single status is given. */
    public record TaskFilter(
            AdminTaskStatus status,
            boolean openOnly,
            AdminTaskType taskType,
            boolean mineOnly,
            boolean unassignedOnly,
            Long assignedAdminId,
            String referenceType,
            String referenceId) {
    }

    @Transactional(readOnly = true)
    public Page<AdminTaskDto> listTasks(TaskFilter filter, Long currentAdminId, int page, int size) {
        Pageable pageable = PageRequests.of(page, size);
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        Map<String, Object> params = new HashMap<>();

        if (filter.status() != null) {
            where.append(" AND t.status = :status");
            params.put("status", filter.status());
        } else if (filter.openOnly()) {
            where.append(" AND t.status IN :openStatuses");
            params.put("openStatuses", UNCLOSED);
        }
        if (filter.taskType() != null) {
            where.append(" AND t.taskType = :taskType");
            params.put("taskType", filter.taskType());
        }
        if (filter.mineOnly()) {
            where.append(" AND t.assignedAdmin.id = :mineId");
            params.put("mineId", currentAdminId);
        } else if (filter.assignedAdminId() != null) {
            where.append(" AND t.assignedAdmin.id = :assigneeId");
            params.put("assigneeId", filter.assignedAdminId());
        }
        if (filter.unassignedOnly()) {
            where.append(" AND t.assignedAdmin IS NULL");
        }
        if (filter.referenceType() != null && !filter.referenceType().isBlank()) {
            where.append(" AND t.referenceType = :referenceType");
            params.put("referenceType", filter.referenceType().trim());
        }
        if (filter.referenceId() != null && !filter.referenceId().isBlank()) {
            where.append(" AND t.referenceId = :referenceId");
            params.put("referenceId", filter.referenceId().trim());
        }

        TypedQuery<AdminTask> dataQuery = entityManager.createQuery(
                "SELECT t FROM AdminTask t LEFT JOIN FETCH t.assignedAdmin" + where + WORK_QUEUE_ORDER,
                AdminTask.class);
        TypedQuery<Long> countQuery = entityManager.createQuery(
                "SELECT COUNT(t) FROM AdminTask t" + where, Long.class);
        params.forEach((k, v) -> {
            dataQuery.setParameter(k, v);
            countQuery.setParameter(k, v);
        });

        dataQuery.setParameter("unclosed", UNCLOSED);
        dataQuery.setParameter("pUrgent", AdminTaskPriority.URGENT);
        dataQuery.setParameter("pHigh", AdminTaskPriority.HIGH);
        dataQuery.setParameter("pNormal", AdminTaskPriority.NORMAL);
        dataQuery.setFirstResult((int) pageable.getOffset());
        dataQuery.setMaxResults(pageable.getPageSize());

        List<AdminTask> tasks = dataQuery.getResultList();
        return new PageImpl<>(toDtos(tasks), pageable, countQuery.getSingleResult());
    }

    @Transactional(readOnly = true)
    public AdminTaskDto getTask(Long taskId) {
        return toDtos(List.of(findOrThrow(taskId))).get(0);
    }

    /** Latest task for a record, for the complaint and support request views. */
    @Transactional(readOnly = true)
    public Optional<AdminTaskRefDto> findTaskRef(String referenceType, String referenceId) {
        return adminTaskRepository.findFirstByReferenceTypeAndReferenceIdOrderByCreatedAtDesc(referenceType, referenceId)
                .map(AdminTaskService::toRef);
    }

    @Transactional
    public AdminTaskDto createManualTask(AdminCreateTaskRequest request, AdminAccount creator) {
        AdminTask task = AdminTask.builder()
                .taskNo(nextTaskNo())
                .taskType(request.taskType())
                .status(AdminTaskStatus.OPEN)
                .priority(request.priority() != null ? request.priority() : AdminTaskPriority.NORMAL)
                .title(request.title().trim())
                .description(request.description() != null ? request.description().trim() : null)
                .dueAt(request.dueAt())
                .build();
        adminTaskRepository.save(task);

        auditLogService.logAdminAction(
                creator.getId(), creator.getEmail(),
                "ADMIN_TASK_CREATED",
                "task:" + task.getTaskNo(),
                task.getTitle());

        assignmentService.assignIfPossible(task.getId());
        return getTask(task.getId());
    }

    @Transactional
    public AdminTaskDto createAppealTask(String complaintId, LocalDateTime dueAt) {
        var existing = adminTaskRepository.findFirstByReferenceTypeAndReferenceIdAndStatusIn(
                REF_APPEAL, complaintId, UNCLOSED);
        if (existing.isPresent()) {
            return toDtos(List.of(existing.get())).get(0);
        }
        AdminTask task = AdminTask.builder()
                .taskNo(nextTaskNo())
                .taskType(AdminTaskType.APPEAL_REVIEW)
                .status(AdminTaskStatus.OPEN)
                .priority(AdminTaskPriority.HIGH)
                .title("İtiraz İncelemesi #" + complaintId)
                .description("Kullanıcı itirazı 2 saat içinde incelenmezse Aura AI tarafından devralınacaktır.")
                .referenceType(REF_APPEAL)
                .referenceId(complaintId)
                .dueAt(dueAt)
                .build();
        adminTaskRepository.save(task);
        assignmentService.assignIfPossible(task.getId());
        return getTask(task.getId());
    }

    @Transactional
    public AdminTaskDto createComplaintTask(String complaintId, String targetLabel, String reason, LocalDateTime dueAt) {
        var existing = adminTaskRepository.findFirstByReferenceTypeAndReferenceIdAndStatusIn(
                REF_COMPLAINT, complaintId, UNCLOSED);
        if (existing.isPresent()) {
            return toDtos(List.of(existing.get())).get(0);
        }
        String safeReason = (reason != null && !reason.isBlank()) ? reason.trim() : "Şikayet İncelemesi";
        String title = safeReason.length() > 160 ? safeReason.substring(0, 160) : safeReason;
        String desc = (targetLabel != null && !targetLabel.isBlank() ? "Hedef: " + targetLabel + " - " : "")
                + "2 saat içinde bir yönetici üstlenmezse Aura AI tarafından devralınacaktır.";
        AdminTask task = AdminTask.builder()
                .taskNo(nextTaskNo())
                .taskType(AdminTaskType.COMPLAINT_REVIEW)
                .status(AdminTaskStatus.OPEN)
                .priority(AdminTaskPriority.HIGH)
                .title("Şikayet: " + title)
                .description(desc)
                .referenceType(REF_COMPLAINT)
                .referenceId(complaintId)
                .dueAt(dueAt)
                .build();
        adminTaskRepository.save(task);
        assignmentService.assignIfPossible(task.getId());
        return getTask(task.getId());
    }

    @Transactional
    public AdminTaskDto createSupportTask(Long requestId, String requestNo, String subjectLabel, String category,
                                          LocalDateTime dueAt) {
        String referenceId = String.valueOf(requestId);
        var existing = adminTaskRepository.findFirstByReferenceTypeAndReferenceIdAndStatusIn(
                REF_SUPPORT, referenceId, UNCLOSED);
        if (existing.isPresent()) {
            return toDtos(List.of(existing.get())).get(0);
        }
        AdminTask task = AdminTask.builder()
                .taskNo(nextTaskNo())
                .taskType(AdminTaskType.SUPPORT_REQUEST)
                .status(AdminTaskStatus.OPEN)
                .priority(AdminTaskPriority.NORMAL)
                .title("Yardım Talebi " + requestNo + " (" + subjectLabel + ")")
                .description("Kategori: " + category)
                .referenceType(REF_SUPPORT)
                .referenceId(referenceId)
                .dueAt(dueAt)
                .build();
        adminTaskRepository.save(task);
        assignmentService.assignIfPossible(task.getId());
        return getTask(task.getId());
    }

    /**
     * Opens the approval task for a pending account block. The requester is excluded: routing, claim and
     * reassignment skip them, so the block is always decided by a second admin.
     */
    @Transactional
    public AdminTaskDto createSanctionApprovalTask(UUID sanctionId, String sanctionNo, String userLabel,
                                                   String reasonLabel, Long requesterAdminId, LocalDateTime dueAt) {
        String referenceId = sanctionId.toString();
        var existing = adminTaskRepository.findFirstByReferenceTypeAndReferenceIdAndStatusIn(
                REF_SANCTION_APPROVAL, referenceId, UNCLOSED);
        if (existing.isPresent()) {
            return toDtos(List.of(existing.get())).get(0);
        }
        AdminTask task = AdminTask.builder()
                .taskNo(nextTaskNo())
                .taskType(AdminTaskType.SANCTION_APPROVAL)
                .status(AdminTaskStatus.OPEN)
                .priority(AdminTaskPriority.HIGH)
                .title("Hesap kapatma onayı " + sanctionNo + " (" + userLabel + ")")
                .description("Gerekçe: " + reasonLabel)
                .referenceType(REF_SANCTION_APPROVAL)
                .referenceId(referenceId)
                .excludedAdminId(requesterAdminId)
                .dueAt(dueAt)
                .build();
        adminTaskRepository.save(task);
        assignmentService.assignIfPossible(task.getId());
        return getTask(task.getId());
    }

    /**
     * Closes an approval task nobody decided (the request went stale). The assignee is cleared so the routed but
     * idle admin is not credited with a closed task in the monthly metrics.
     */
    @Transactional
    public void closeSanctionApprovalTaskBySystem(UUID sanctionId, String note) {
        adminTaskRepository.findFirstByReferenceTypeAndReferenceIdAndStatusIn(
                        REF_SANCTION_APPROVAL, sanctionId.toString(), UNCLOSED)
                .ifPresent(task -> {
                    task.setStatus(AdminTaskStatus.CLOSED);
                    task.setAssignedAdmin(null);
                    task.setClosedAt(LocalDateTime.now());
                    task.setResolutionNote(note);
                    adminTaskRepository.save(task);
                });
    }

    @Transactional
    public void closeSanctionApprovalTaskByAdmin(UUID sanctionId, AdminAccount admin, String resolutionNote) {
        closeReferencedTask(REF_SANCTION_APPROVAL, sanctionId.toString(), admin, resolutionNote);
    }

    /**
     * Claims an OPEN task that is unassigned or routed to {@code actor}. Claiming a complaint task takes the
     * complaint out of the Aura queue; claiming a support task marks the request IN_PROGRESS.
     */
    @Transactional
    public AdminTaskDto claimTask(Long taskId, AdminAccount actor) {
        AdminTask current = findOrThrow(taskId);
        if (current.getStatus() != AdminTaskStatus.OPEN) {
            throw new BusinessException(AdminErrorCodes.ADMIN_TASK_NOT_OPEN);
        }
        if (current.getAssignedAdmin() != null && !current.getAssignedAdmin().getId().equals(actor.getId())) {
            throw new BusinessException(AdminErrorCodes.ADMIN_TASK_ASSIGNED_TO_OTHER);
        }
        requireNotExcluded(current, actor.getId());
        LocalDateTime now = LocalDateTime.now();
        AdminAccount managedAdmin = adminAccountRepository.getReferenceById(actor.getId());
        if (adminTaskRepository.claimIfOpen(taskId, managedAdmin, now) == 0) {
            throw new BusinessException(AdminErrorCodes.ADMIN_TASK_NOT_OPEN);
        }
        AdminTask task = findOrThrow(taskId);

        if (REF_COMPLAINT.equals(task.getReferenceType()) && task.getReferenceId() != null) {
            String complaintId = task.getReferenceId();
            complaintRepository.claimForReview(complaintId, now);
            removeComplaintFromRedisAfterCommit(complaintId);
        } else if (REF_SUPPORT.equals(task.getReferenceType()) && task.getReferenceId() != null) {
            supportRequestRepository.markInProgress(Long.valueOf(task.getReferenceId()),
                    adminAccountRepository.getReferenceById(actor.getId()), now);
        }
        return toDtos(List.of(task)).get(0);
    }

    /**
     * Routes or transfers a task. OPEN tasks are routed (still unclaimed); IN_PROGRESS tasks move with their
     * claim to the new owner. {@code adminId == null} returns an OPEN task to the pool.
     */
    @Transactional
    public AdminTaskDto assignTask(Long taskId, AdminAssignTaskRequest request, AdminAccount actor) {
        AdminTask task = findOrThrow(taskId);
        if (task.getStatus() == AdminTaskStatus.CLOSED || task.getStatus() == AdminTaskStatus.EXPIRED_TO_AI) {
            throw new BusinessException(AdminErrorCodes.ADMIN_TASK_ALREADY_CLOSED);
        }
        LocalDateTime now = LocalDateTime.now();
        String target;
        if (request.adminId() == null) {
            if (task.getStatus() != AdminTaskStatus.OPEN) {
                throw new BusinessException(AdminErrorCodes.ADMIN_TASK_NOT_OPEN);
            }
            task.setAssignedAdmin(null);
            task.setAssignedAt(null);
            target = "pool";
        } else {
            AdminAccount assignee = adminAccountRepository.findById(request.adminId())
                    .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_NOT_FOUND));
            if (assignee.getStatus() != AdminStatus.ACTIVE) {
                throw new BusinessException(AdminErrorCodes.ADMIN_ASSIGNEE_NOT_ACTIVE);
            }
            requireNotExcluded(task, assignee.getId());
            task.setAssignedAdmin(assignee);
            task.setAssignedAt(now);
            if (task.getStatus() == AdminTaskStatus.IN_PROGRESS) {
                task.setClaimedAt(now);
                // The claim moves, so the help request shows its new handler right away, not only on answer.
                if (REF_SUPPORT.equals(task.getReferenceType()) && task.getReferenceId() != null) {
                    supportRequestRepository.reassignHandler(Long.valueOf(task.getReferenceId()), assignee, now);
                }
            }
            target = assignee.getAdminNo();
        }
        adminTaskRepository.save(task);

        auditLogService.logAdminAction(
                actor.getId(), actor.getEmail(),
                "ADMIN_TASK_ASSIGNED:" + target,
                "task:" + task.getTaskNo(),
                request.reason().trim());
        return toDtos(List.of(task)).get(0);
    }

    /** Closes a manual task. Record-backed tasks are rejected: they close through the record's decision. */
    @Transactional
    public AdminTaskDto closeTask(Long taskId, String resolutionNote, AdminAccount actor) {
        AdminTask task = findOrThrow(taskId);
        if (task.getStatus() == AdminTaskStatus.CLOSED || task.getStatus() == AdminTaskStatus.EXPIRED_TO_AI) {
            throw new BusinessException(AdminErrorCodes.ADMIN_TASK_ALREADY_CLOSED);
        }
        if (isDomainTask(task)) {
            throw new BusinessException(AdminErrorCodes.ADMIN_TASK_REQUIRES_DOMAIN_ACTION);
        }
        if (task.getAssignedAdmin() != null && !task.getAssignedAdmin().getId().equals(actor.getId())) {
            throw new BusinessException(AdminErrorCodes.ADMIN_TASK_ASSIGNED_TO_OTHER);
        }
        LocalDateTime now = LocalDateTime.now();
        if (task.getAssignedAdmin() == null) {
            task.setAssignedAdmin(adminAccountRepository.getReferenceById(actor.getId()));
            task.setAssignedAt(now);
        }
        if (task.getClaimedAt() == null) {
            task.setClaimedAt(now);
        }
        task.setStatus(AdminTaskStatus.CLOSED);
        task.setClosedAt(now);
        task.setResolutionNote(resolutionNote.trim());
        adminTaskRepository.save(task);

        auditLogService.logAdminAction(
                actor.getId(), actor.getEmail(),
                "ADMIN_TASK_CLOSED",
                "task:" + task.getTaskNo(),
                resolutionNote.trim());

        assignmentService.distributeOpenPool();
        return toDtos(List.of(task)).get(0);
    }

    /**
     * Help-request SLA breach: a support task past its due time is raised to URGENT once, and if it was only
     * routed (OPEN, never claimed) it goes back to the pool so another available admin gets it first. Returns
     * how many tasks were escalated.
     */
    @Transactional
    public int escalateOverdueSupportTasks(LocalDateTime now) {
        List<AdminTask> overdue = adminTaskRepository.findOverdueNotEscalated(REF_SUPPORT, UNCLOSED, now,
                AdminTaskPriority.URGENT, PageRequests.of(0, ESCALATION_BATCH));
        int released = 0;
        for (AdminTask task : overdue) {
            task.setPriority(AdminTaskPriority.URGENT);
            if (task.getStatus() == AdminTaskStatus.OPEN && task.getAssignedAdmin() != null) {
                task.setAssignedAdmin(null);
                task.setAssignedAt(null);
                released++;
            }
            adminTaskRepository.save(task);
            auditLogService.logAdminAction(null, "system", "ADMIN_TASK_SLA_ESCALATED", "task:" + task.getTaskNo(),
                    "Yanıt süresi doldu; öncelik ACİL yapıldı");
        }
        if (released > 0) {
            adminTaskRepository.flush();
            assignmentService.distributeOpenPool();
        }
        if (!overdue.isEmpty()) {
            log.info("Escalated {} overdue support task(s), {} returned to the pool", overdue.size(), released);
        }
        return overdue.size();
    }

    /** Unclosed help-request tasks past their due time, for the sidebar count. */
    @Transactional(readOnly = true)
    public long countOverdueSupportTasks(LocalDateTime now) {
        return adminTaskRepository.countOverdue(REF_SUPPORT, UNCLOSED, now);
    }

    @Transactional
    public void closeAppealTaskByAdmin(String complaintId, AdminAccount admin, String resolutionNote) {
        closeReferencedTask(REF_APPEAL, complaintId, admin, resolutionNote);
    }

    @Transactional
    public void closeComplaintTaskByAdmin(String complaintId, AdminAccount admin, String resolutionNote) {
        closeReferencedTask(REF_COMPLAINT, complaintId, admin, resolutionNote);
    }

    @Transactional
    public void closeSupportTaskByAdmin(Long requestId, AdminAccount admin, String resolutionNote) {
        closeReferencedTask(REF_SUPPORT, String.valueOf(requestId), admin, resolutionNote);
    }

    @Transactional
    public void expireAppealTaskToAi(String complaintId) {
        expireToAi(REF_APPEAL, complaintId,
                "2 saatlik admin SLA süresi dolduğu için Aura AI tarafından sonuçlandırıldı.");
    }

    @Transactional
    public void expireComplaintTaskToAi(String complaintId) {
        expireToAi(REF_COMPLAINT, complaintId,
                "2 saat içinde yönetici üstlenmediği için Aura AI tarafından sonuçlandırıldı.");
    }

    /**
     * A record whose task another admin has claimed (IN_PROGRESS) is theirs to decide; others must reassign first.
     * Routed but unclaimed tasks may be taken over by whoever decides.
     */
    @Transactional(readOnly = true)
    public void ensureNotHeldByOther(String referenceType, String referenceId, AdminAccount admin) {
        adminTaskRepository.findFirstByReferenceTypeAndReferenceIdAndStatusIn(
                        referenceType, referenceId, List.of(AdminTaskStatus.IN_PROGRESS))
                .filter(task -> task.getAssignedAdmin() != null
                        && !task.getAssignedAdmin().getId().equals(admin.getId()))
                .ifPresent(task -> {
                    throw new BusinessException(AdminErrorCodes.ADMIN_TASK_ASSIGNED_TO_OTHER);
                });
    }

    private static void requireNotExcluded(AdminTask task, Long adminId) {
        if (task.getExcludedAdminId() != null && task.getExcludedAdminId().equals(adminId)) {
            throw new BusinessException(AdminErrorCodes.ADMIN_TASK_EXCLUDED);
        }
    }

    public static boolean isDomainTask(AdminTask task) {
        return task.getReferenceType() != null && DOMAIN_REFERENCES.contains(task.getReferenceType());
    }

    /** The deciding admin owns the task's outcome (and its monthly metric), whoever held it before. */
    private void closeReferencedTask(String referenceType, String referenceId, AdminAccount admin, String note) {
        adminTaskRepository.findFirstByReferenceTypeAndReferenceIdAndStatusIn(referenceType, referenceId, UNCLOSED)
                .ifPresent(task -> {
                    LocalDateTime now = LocalDateTime.now();
                    task.setAssignedAdmin(adminAccountRepository.getReferenceById(admin.getId()));
                    if (task.getAssignedAt() == null) {
                        task.setAssignedAt(now);
                    }
                    if (task.getClaimedAt() == null) {
                        task.setClaimedAt(now);
                    }
                    task.setStatus(AdminTaskStatus.CLOSED);
                    task.setClosedAt(now);
                    task.setResolutionNote(note);
                    adminTaskRepository.save(task);
                });
    }

    private void expireToAi(String referenceType, String referenceId, String note) {
        adminTaskRepository.findFirstByReferenceTypeAndReferenceIdAndStatusIn(referenceType, referenceId, UNCLOSED)
                .ifPresent(task -> {
                    task.setStatus(AdminTaskStatus.EXPIRED_TO_AI);
                    task.setClosedAt(LocalDateTime.now());
                    task.setResolutionNote(note);
                    adminTaskRepository.save(task);
                });
    }

    private void removeComplaintFromRedisAfterCommit(String complaintId) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    try {
                        complaintReviewQueue.remove(complaintId);
                    } catch (Exception e) {
                        log.warn("Failed to remove claimed complaint {} from Redis queue: {}", complaintId, e.getMessage());
                    }
                }
            });
        } else {
            complaintReviewQueue.remove(complaintId);
        }
    }

    private AdminTask findOrThrow(Long taskId) {
        return adminTaskRepository.findById(taskId)
                .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_TASK_NOT_FOUND));
    }

    private String nextTaskNo() {
        long seq = adminTaskRepository.nextTaskNoSequence();
        return String.format("TSK-%d-%04d", Year.now().getValue(), seq);
    }

    /** Resolves every task's referenced record in two batch queries (complaints, support requests). */
    private List<AdminTaskDto> toDtos(List<AdminTask> tasks) {
        Set<String> complaintIds = new HashSet<>();
        Set<Long> supportIds = new HashSet<>();
        Set<UUID> sanctionIds = new HashSet<>();
        for (AdminTask t : tasks) {
            if (t.getReferenceId() == null) continue;
            if (REF_SANCTION_APPROVAL.equals(t.getReferenceType())) {
                try {
                    sanctionIds.add(UUID.fromString(t.getReferenceId()));
                } catch (IllegalArgumentException e) {
                    log.warn("Task {} has a malformed sanction reference {}", t.getTaskNo(), t.getReferenceId());
                }
                continue;
            }
            if (REF_COMPLAINT.equals(t.getReferenceType()) || REF_APPEAL.equals(t.getReferenceType())) {
                complaintIds.add(t.getReferenceId());
            } else if (REF_SUPPORT.equals(t.getReferenceType())) {
                try {
                    supportIds.add(Long.valueOf(t.getReferenceId()));
                } catch (NumberFormatException e) {
                    log.warn("Task {} has a non-numeric support reference {}", t.getTaskNo(), t.getReferenceId());
                }
            }
        }
        Map<String, Complaint> complaints = complaintIds.isEmpty() ? Map.of()
                : complaintRepository.findAllWithParties(complaintIds).stream()
                        .collect(Collectors.toMap(Complaint::getId, Function.identity()));
        Map<Long, SupportRequest> supports = supportIds.isEmpty() ? Map.of()
                : supportRequestRepository.findAllWithUserAndOrder(supportIds).stream()
                        .collect(Collectors.toMap(SupportRequest::getId, Function.identity()));

        Map<String, UserSanction> sanctions = sanctionIds.isEmpty() ? Map.of()
                : sanctionRepository.findAllWithUser(sanctionIds).stream()
                        .collect(Collectors.toMap(s -> s.getId().toString(), Function.identity()));

        List<AdminTaskDto> out = new ArrayList<>(tasks.size());
        for (AdminTask t : tasks) {
            out.add(toDto(t, REF_SANCTION_APPROVAL.equals(t.getReferenceType())
                    ? sanctionReference(t, sanctions.get(t.getReferenceId()))
                    : resolveReference(t, complaints, supports)));
        }
        return out;
    }

    private static AdminTaskReferenceDto sanctionReference(AdminTask t, UserSanction s) {
        if (s == null) {
            return new AdminTaskReferenceDto(t.getReferenceType(), t.getReferenceId(), null, null, null, null);
        }
        var user = s.getUser();
        return new AdminTaskReferenceDto(t.getReferenceType(), t.getReferenceId(), s.getSanctionNo(),
                s.getStatus().name(), user != null ? user.getId() : null, user != null ? user.getEmail() : null);
    }

    private static AdminTaskReferenceDto resolveReference(AdminTask t, Map<String, Complaint> complaints,
                                                          Map<Long, SupportRequest> supports) {
        if (t.getReferenceType() == null || t.getReferenceId() == null) {
            return null;
        }
        if (REF_COMPLAINT.equals(t.getReferenceType()) || REF_APPEAL.equals(t.getReferenceType())) {
            Complaint c = complaints.get(t.getReferenceId());
            if (c == null) {
                return new AdminTaskReferenceDto(t.getReferenceType(), t.getReferenceId(), null, null, null, null);
            }
            var subject = c.getComplainedUser();
            String state = REF_APPEAL.equals(t.getReferenceType()) ? c.getAppealStatus().name() : c.getStatus().name();
            return new AdminTaskReferenceDto(t.getReferenceType(), t.getReferenceId(), c.getReason(), state,
                    subject != null ? subject.getId() : null, subject != null ? subject.getEmail() : null);
        }
        if (REF_SUPPORT.equals(t.getReferenceType())) {
            SupportRequest r;
            try {
                r = supports.get(Long.valueOf(t.getReferenceId()));
            } catch (NumberFormatException e) {
                r = null;
            }
            if (r == null) {
                return new AdminTaskReferenceDto(t.getReferenceType(), t.getReferenceId(), null, null, null, null);
            }
            String label = r.getRequestNo() + (r.getOrder() != null ? " · " + r.getOrder().getOrderNumber() : "");
            return new AdminTaskReferenceDto(t.getReferenceType(), t.getReferenceId(), label, r.getStatus().name(),
                    r.getUser() != null ? r.getUser().getId() : null,
                    r.getUser() != null ? r.getUser().getEmail() : null);
        }
        return new AdminTaskReferenceDto(t.getReferenceType(), t.getReferenceId(), null, null, null, null);
    }

    private static AdminTaskDto toDto(AdminTask t, AdminTaskReferenceDto reference) {
        AdminAccount a = t.getAssignedAdmin();
        return new AdminTaskDto(
                t.getId(),
                t.getTaskNo(),
                t.getTaskType(),
                t.getStatus(),
                t.getPriority(),
                t.getTitle(),
                t.getDescription(),
                t.getReferenceType(),
                t.getReferenceId(),
                reference,
                !isDomainTask(t),
                a != null ? a.getId() : null,
                a != null ? a.getAdminNo() : null,
                a != null ? a.getFullName() : null,
                t.getAssignedAt(),
                t.getClaimedAt(),
                t.getDueAt(),
                t.getClosedAt(),
                t.getResolutionNote(),
                t.getCreatedAt(),
                t.getExcludedAdminId()
        );
    }

    static AdminTaskRefDto toRef(AdminTask t) {
        AdminAccount a = t.getAssignedAdmin();
        return new AdminTaskRefDto(
                t.getId(),
                t.getTaskNo(),
                t.getStatus(),
                a != null ? a.getId() : null,
                a != null ? a.getFullName() : null,
                t.getDueAt(),
                t.getClaimedAt());
    }
}
