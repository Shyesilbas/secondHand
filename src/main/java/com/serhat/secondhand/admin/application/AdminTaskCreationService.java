package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminCreateTaskRequest;
import com.serhat.secondhand.admin.dto.AdminTaskDto;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.entity.AdminTask;
import com.serhat.secondhand.admin.entity.AdminTaskPriority;
import com.serhat.secondhand.admin.entity.AdminTaskStatus;
import com.serhat.secondhand.admin.entity.AdminTaskType;
import com.serhat.secondhand.admin.repository.AdminTaskRepository;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.Year;
import java.util.UUID;

import static com.serhat.secondhand.admin.application.AdminTaskReferences.*;

/**
 * Opens admin tasks and routes them to an available admin. A record has at most one unclosed task: asking again
 * returns the open one.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class AdminTaskCreationService {

    private static final int MAX_REASON_IN_TITLE = 160;

    private final AdminTaskRepository adminTaskRepository;
    private final AdminTaskAssignmentService assignmentService;
    private final AdminTaskQueryService queryService;
    private final AdminTaskDtoAssembler dtoAssembler;
    private final AuditLogService auditLogService;

    public AdminTaskDto createManualTask(AdminCreateTaskRequest request, AdminAccount creator) {
        AdminTask task = save(AdminTask.builder()
                .taskType(request.taskType())
                .priority(request.priority() != null ? request.priority() : AdminTaskPriority.NORMAL)
                .title(request.title().trim())
                .description(request.description() != null ? request.description().trim() : null)
                .dueAt(request.dueAt()));
        auditLogService.logAdminAction(
                creator.getId(), creator.getEmail(),
                "ADMIN_TASK_CREATED",
                "task:" + task.getTaskNo(),
                task.getTitle());
        return route(task);
    }

    public AdminTaskDto createAppealTask(String complaintId, LocalDateTime dueAt) {
        return openForRecord(REF_APPEAL, complaintId, AdminTask.builder()
                .taskType(AdminTaskType.APPEAL_REVIEW)
                .priority(AdminTaskPriority.HIGH)
                .title("İtiraz İncelemesi #" + complaintId)
                .description("Kullanıcı itirazı 2 saat içinde incelenmezse Aura AI tarafından devralınacaktır.")
                .dueAt(dueAt));
    }

    public AdminTaskDto createComplaintTask(String complaintId, String targetLabel, String reason, LocalDateTime dueAt) {
        String safeReason = (reason != null && !reason.isBlank()) ? reason.trim() : "Şikayet İncelemesi";
        String title = safeReason.length() > MAX_REASON_IN_TITLE
                ? safeReason.substring(0, MAX_REASON_IN_TITLE) : safeReason;
        String target = targetLabel != null && !targetLabel.isBlank() ? "Hedef: " + targetLabel + " - " : "";
        return openForRecord(REF_COMPLAINT, complaintId, AdminTask.builder()
                .taskType(AdminTaskType.COMPLAINT_REVIEW)
                .priority(AdminTaskPriority.HIGH)
                .title("Şikayet: " + title)
                .description(target + "2 saat içinde bir yönetici üstlenmezse Aura AI tarafından devralınacaktır.")
                .dueAt(dueAt));
    }

    public AdminTaskDto createSupportTask(Long requestId, String requestNo, String subjectLabel, String category,
                                          LocalDateTime dueAt) {
        return openForRecord(REF_SUPPORT, String.valueOf(requestId), AdminTask.builder()
                .taskType(AdminTaskType.SUPPORT_REQUEST)
                .priority(AdminTaskPriority.NORMAL)
                .title("Yardım Talebi " + requestNo + " (" + subjectLabel + ")")
                .description("Kategori: " + category)
                .dueAt(dueAt));
    }

    /**
     * Opens the approval task for a pending account block. The requester is excluded: routing, claim and
     * reassignment skip them, so the block is always decided by a second admin.
     */
    public AdminTaskDto createSanctionApprovalTask(UUID sanctionId, String sanctionNo, String userLabel,
                                                   String reasonLabel, Long requesterAdminId, LocalDateTime dueAt) {
        return openForRecord(REF_SANCTION_APPROVAL, sanctionId.toString(), AdminTask.builder()
                .taskType(AdminTaskType.SANCTION_APPROVAL)
                .priority(AdminTaskPriority.HIGH)
                .title("Hesap kapatma onayı " + sanctionNo + " (" + userLabel + ")")
                .description("Gerekçe: " + reasonLabel)
                .excludedAdminId(requesterAdminId)
                .dueAt(dueAt));
    }

    private AdminTaskDto openForRecord(String referenceType, String referenceId, AdminTask.AdminTaskBuilder task) {
        return adminTaskRepository
                .findFirstByReferenceTypeAndReferenceIdAndStatusIn(referenceType, referenceId, UNCLOSED)
                .map(dtoAssembler::toDto)
                .orElseGet(() -> route(save(task.referenceType(referenceType).referenceId(referenceId))));
    }

    private AdminTask save(AdminTask.AdminTaskBuilder task) {
        return adminTaskRepository.save(task
                .taskNo(String.format("TSK-%d-%04d", Year.now().getValue(), adminTaskRepository.nextTaskNoSequence()))
                .status(AdminTaskStatus.OPEN)
                .build());
    }

    /** The routing update runs in the database, so the task is read again afterwards. */
    private AdminTaskDto route(AdminTask task) {
        assignmentService.assignIfPossible(task.getId());
        return queryService.getTask(task.getId());
    }
}
