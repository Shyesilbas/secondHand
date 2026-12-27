package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.core.util.AfterCommit;
import com.serhat.secondhand.admin.dto.AdminAssignTaskRequest;
import com.serhat.secondhand.admin.dto.AdminTaskDto;
import com.serhat.secondhand.admin.entity.*;
import com.serhat.secondhand.admin.repository.AdminAccountRepository;
import com.serhat.secondhand.admin.repository.AdminTaskRepository;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.complaint.queue.ComplaintReviewQueue;
import com.serhat.secondhand.complaint.repository.ComplaintRepository;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.dto.PageRequests;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.support.repository.SupportRequestRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static com.serhat.secondhand.admin.application.AdminTaskReferences.*;

/**
 * Life of an admin task after it is opened: claim, reassignment, escalation and closing. Tasks are opened by
 * {@link AdminTaskCreationService} and read through {@link AdminTaskQueryService}.
 * <p>
 * Tasks that mirror a record ({@link AdminTaskReferences#RECORD_BACKED}) close only through that record's decision
 * ({@link AdminComplaintService}, {@link AdminAppealService}, {@link AdminSupportService}); the generic close
 * endpoint rejects them so a task can never be CLOSED while its complaint, appeal or support request is still open.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AdminTaskService {

    private static final int ESCALATION_BATCH = 100;

    private final AdminTaskRepository adminTaskRepository;
    private final AdminAccountRepository adminAccountRepository;
    private final AuditLogService auditLogService;
    private final ComplaintRepository complaintRepository;
    private final ComplaintReviewQueue complaintReviewQueue;
    private final SupportRequestRepository supportRequestRepository;
    private final AdminTaskAssignmentService assignmentService;
    private final AdminTaskDtoAssembler dtoAssembler;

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
        return dtoAssembler.toDto(task);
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
        return dtoAssembler.toDto(task);
    }

    /** Closes a manual task. Record-backed tasks are rejected: they close through the record's decision. */
    @Transactional
    public AdminTaskDto closeTask(Long taskId, String resolutionNote, AdminAccount actor) {
        AdminTask task = findOrThrow(taskId);
        if (task.getStatus() == AdminTaskStatus.CLOSED || task.getStatus() == AdminTaskStatus.EXPIRED_TO_AI) {
            throw new BusinessException(AdminErrorCodes.ADMIN_TASK_ALREADY_CLOSED);
        }
        if (AdminTaskReferences.isRecordBacked(task)) {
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
        return dtoAssembler.toDto(task);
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
        AfterCommit.runOrLog("remove claimed complaint " + complaintId + " from the review queue",
                () -> complaintReviewQueue.remove(complaintId));
    }

    private AdminTask findOrThrow(Long taskId) {
        return adminTaskRepository.findById(taskId)
                .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_TASK_NOT_FOUND));
    }
}
