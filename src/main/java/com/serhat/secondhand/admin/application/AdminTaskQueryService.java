package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminTaskDto;
import com.serhat.secondhand.admin.dto.AdminTaskRefDto;
import com.serhat.secondhand.admin.entity.AdminTask;
import com.serhat.secondhand.admin.entity.AdminTaskPriority;
import com.serhat.secondhand.admin.entity.AdminTaskStatus;
import com.serhat.secondhand.admin.entity.AdminTaskType;
import com.serhat.secondhand.admin.repository.AdminTaskRepository;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.core.dto.PageRequests;
import com.serhat.secondhand.core.exception.BusinessException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static com.serhat.secondhand.admin.application.AdminTaskReferences.*;

/** Reads the admin task queue: lists, single tasks and counts. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminTaskQueryService {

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
    private final AdminTaskDtoAssembler dtoAssembler;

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

    public Page<AdminTaskDto> listTasks(TaskFilter filter, Long currentAdminId, int page, int size) {
        Pageable pageable = PageRequests.of(page, size);
        AdminPageQuery query = new AdminPageQuery();

        if (filter.status() != null) {
            query.and("t.status = :status");
            query.param("status", filter.status());
        } else if (filter.openOnly()) {
            query.and("t.status IN :openStatuses");
            query.param("openStatuses", UNCLOSED);
        }
        query.andEquals("t.taskType", "taskType", filter.taskType());
        if (filter.mineOnly()) {
            query.and("t.assignedAdmin.id = :mineId");
            query.param("mineId", currentAdminId);
        } else {
            query.andEquals("t.assignedAdmin.id", "assigneeId", filter.assignedAdminId());
        }
        if (filter.unassignedOnly()) {
            query.and("t.assignedAdmin IS NULL");
        }
        if (filter.referenceType() != null && !filter.referenceType().isBlank()) {
            query.and("t.referenceType = :referenceType");
            query.param("referenceType", filter.referenceType().trim());
        }
        if (filter.referenceId() != null && !filter.referenceId().isBlank()) {
            query.and("t.referenceId = :referenceId");
            query.param("referenceId", filter.referenceId().trim());
        }

        query.orderParam("unclosed", UNCLOSED)
                .orderParam("pUrgent", AdminTaskPriority.URGENT)
                .orderParam("pHigh", AdminTaskPriority.HIGH)
                .orderParam("pNormal", AdminTaskPriority.NORMAL);
        return query.fetch(entityManager, AdminTask.class,
                "SELECT t FROM AdminTask t LEFT JOIN FETCH t.assignedAdmin", "SELECT COUNT(t) FROM AdminTask t",
                WORK_QUEUE_ORDER, pageable, dtoAssembler::toDtos);
    }

    public AdminTaskDto getTask(Long taskId) {
        return dtoAssembler.toDto(adminTaskRepository.findById(taskId)
                .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_TASK_NOT_FOUND)));
    }

    /** Latest task for a record, for the complaint and support request views. */
    public Optional<AdminTaskRefDto> findTaskRef(String referenceType, String referenceId) {
        return adminTaskRepository.findFirstByReferenceTypeAndReferenceIdOrderByCreatedAtDesc(referenceType, referenceId)
                .map(AdminTaskDtoAssembler::toRef);
    }

    /** Latest task of each record on a list page, by record id; one query for the whole page. */
    public Map<String, AdminTaskRefDto> findTaskRefs(String referenceType, List<String> referenceIds) {
        if (referenceIds.isEmpty()) {
            return Map.of();
        }
        Map<String, AdminTaskRefDto> refs = new HashMap<>();
        adminTaskRepository.findByReference(referenceType, referenceIds)
                .forEach(t -> refs.putIfAbsent(t.getReferenceId(), AdminTaskDtoAssembler.toRef(t)));
        return refs;
    }

    /** Unclosed help-request tasks past their due time, for the sidebar count. */
    public long countOverdueSupportTasks(LocalDateTime now) {
        return adminTaskRepository.countOverdue(REF_SUPPORT, UNCLOSED, now);
    }
}
