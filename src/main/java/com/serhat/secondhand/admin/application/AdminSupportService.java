package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.config.AdminAssignmentProperties;
import com.serhat.secondhand.admin.dto.AdminSupportRequestDetailDto;
import com.serhat.secondhand.admin.dto.AdminSupportRequestSummaryDto;
import com.serhat.secondhand.admin.dto.AdminTaskRefDto;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.mapper.AdminViewMapper;
import com.serhat.secondhand.admin.repository.AdminAccountRepository;
import com.serhat.secondhand.admin.repository.AdminTaskRepository;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.dto.PageRequests;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.support.application.event.SupportRequestResolvedEvent;
import com.serhat.secondhand.support.entity.SupportCategory;
import com.serhat.secondhand.support.entity.SupportRequest;
import com.serhat.secondhand.support.entity.SupportRequestStatus;
import com.serhat.secondhand.support.mapper.SupportRequestMapper;
import com.serhat.secondhand.support.repository.SupportRequestRepository;
import com.serhat.secondhand.support.util.SupportErrorCodes;
import com.serhat.secondhand.support.validator.SupportRequestValidator;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;
import com.serhat.secondhand.core.util.SearchText;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Admin side of help requests. A request is answered (RESOLVED) only here, which also closes its task and
 * notifies the user; the task queue cannot close it on its own.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AdminSupportService {

    private static final int RECONCILE_BATCH = 100;

    private final SupportRequestRepository supportRequestRepository;
    private final SupportRequestMapper supportRequestMapper;
    private final AdminTaskRepository adminTaskRepository;
    private final AdminAccountRepository adminAccountRepository;
    private final AdminTaskService adminTaskService;
    private final AdminAssignmentProperties assignmentProperties;
    private final AuditLogService auditLogService;
    private final ApplicationEventPublisher eventPublisher;
    private final AdminSanctionService adminSanctionService;

    @PersistenceContext
    private EntityManager entityManager;

    /** Help requests still waiting for an answer; the dashboard count and the {@code open} list filter share it. */
    public static final List<SupportRequestStatus> OPEN_SUPPORT_STATUSES =
            List.of(SupportRequestStatus.OPEN, SupportRequestStatus.IN_PROGRESS);

    /** {@code openOnly} narrows to {@link #OPEN_SUPPORT_STATUSES} and is ignored when a single status is given. */
    public record SupportFilter(SupportRequestStatus status, boolean openOnly, SupportCategory category, Long userId,
                                Long orderId, String query) {
    }

    @Transactional(readOnly = true)
    public Page<AdminSupportRequestSummaryDto> list(SupportFilter filter, int page, int size) {
        Pageable pageable = PageRequests.of(page, size);
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        Map<String, Object> params = new HashMap<>();
        if (filter.status() != null) {
            where.append(" AND r.status = :status");
            params.put("status", filter.status());
        } else if (filter.openOnly()) {
            where.append(" AND r.status IN :openStatuses");
            params.put("openStatuses", OPEN_SUPPORT_STATUSES);
        }
        if (filter.category() != null) {
            where.append(" AND r.category = :category");
            params.put("category", filter.category());
        }
        if (filter.userId() != null) {
            where.append(" AND r.user.id = :userId");
            params.put("userId", filter.userId());
        }
        if (filter.orderId() != null) {
            where.append(" AND r.order.id = :orderId");
            params.put("orderId", filter.orderId());
        }
        String q = SearchText.fold(filter.query());
        if (q != null) {
            // Request no, requester email or name, order no, payment reference (the UI shows its first
            // characters) or the appealed sanction no.
            String like = " LIKE :q" + SearchText.ESCAPE;
            where.append(" AND (LOWER(r.requestNo)" + like + " OR LOWER(u.email)" + like
                    + " OR " + SearchText.fullNameSql("u") + like + " OR LOWER(o.orderNumber)" + like
                    + " OR LOWER(CAST(p.id AS String))" + like + " OR LOWER(sn.sanctionNo)" + like + ")");
            params.put("q", SearchText.containsPattern(q));
        }
        // Payment and sanction are joined only for the text search that reads them.
        String joins = q != null ? " LEFT JOIN r.payment p LEFT JOIN r.sanction sn" : "";
        String from = " FROM SupportRequest r LEFT JOIN r.user u LEFT JOIN r.order o" + joins;
        TypedQuery<SupportRequest> dataQuery = entityManager.createQuery(
                "SELECT r FROM SupportRequest r LEFT JOIN FETCH r.user u LEFT JOIN FETCH r.order o" + joins
                        + where + " ORDER BY r.createdAt DESC", SupportRequest.class);
        TypedQuery<Long> countQuery = entityManager.createQuery("SELECT COUNT(r)" + from + where, Long.class);
        params.forEach((k, v) -> {
            dataQuery.setParameter(k, v);
            countQuery.setParameter(k, v);
        });
        dataQuery.setFirstResult((int) pageable.getOffset());
        dataQuery.setMaxResults(pageable.getPageSize());
        return new PageImpl<>(toSummaries(dataQuery.getResultList()), pageable, countQuery.getSingleResult());
    }

    @Transactional(readOnly = true)
    public AdminSupportRequestDetailDto getDetail(Long id) {
        SupportRequest request = supportRequestRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new BusinessException(SupportErrorCodes.SUPPORT_REQUEST_NOT_FOUND));
        Map<Long, OrderItem> items = request.getOrderItemIds().isEmpty() ? Map.of()
                : supportRequestRepository.findOrderItemsWithListing(request.getOrderItemIds()).stream()
                        .collect(Collectors.toMap(OrderItem::getId, Function.identity()));
        long orderItemCount = request.getOrder() == null ? 0 : entityManager.createQuery(
                        "SELECT COUNT(oi) FROM OrderItem oi WHERE oi.order.id = :orderId", Long.class)
                .setParameter("orderId", request.getOrder().getId())
                .getSingleResult();
        long otherOpen = supportRequestRepository.countByUser_IdAndStatusIn(
                request.getUser().getId(), SupportRequestValidator.OPEN_STATUSES)
                - (request.getStatus() == SupportRequestStatus.RESOLVED ? 0 : 1);
        AdminAccount handler = request.getAssignedAdmin();

        return new AdminSupportRequestDetailDto(
                toSummaries(List.of(request)).get(0),
                request.getMessage(),
                request.getAdminResponse(),
                handler != null ? handler.getId() : null,
                handler != null ? handler.getFullName() : null,
                AdminViewMapper.toUserSummary(request.getUser()),
                supportRequestMapper.toItems(request, items, true),
                request.getOrder() != null ? AdminViewMapper.toOrderSummary(request.getOrder(), orderItemCount) : null,
                AdminViewMapper.toPaymentRef(request.getPayment()),
                request.getSanction() != null ? AdminViewMapper.toSanction(request.getSanction(), LocalDateTime.now()) : null,
                adminSanctionService.forSupportRequest(request.getId()),
                Math.max(0, otherOpen)
        );
    }

    /**
     * Answers and closes a request, closes its task as the resolving admin, and notifies the user after commit.
     * A request claimed by another admin can only be answered by that admin (or after a reassignment).
     */
    @Transactional
    public AdminSupportRequestDetailDto resolve(Long id, String response, AdminAccount admin) {
        SupportRequest request = supportRequestRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new BusinessException(SupportErrorCodes.SUPPORT_REQUEST_NOT_FOUND));
        if (request.getStatus() == SupportRequestStatus.RESOLVED) {
            throw new BusinessException(SupportErrorCodes.SUPPORT_REQUEST_ALREADY_RESOLVED);
        }
        adminTaskService.ensureNotHeldByOther(AdminTaskService.REF_SUPPORT, String.valueOf(id), admin);

        String answer = response.trim();
        String requestNo = request.getRequestNo();
        Long userId = request.getUser().getId();
        if (supportRequestRepository.resolveIfOpen(id, answer, adminAccountRepository.getReferenceById(admin.getId()),
                LocalDateTime.now()) == 0) {
            throw new BusinessException(SupportErrorCodes.SUPPORT_REQUEST_ALREADY_RESOLVED);
        }

        adminTaskService.closeSupportTaskByAdmin(id, admin, answer);
        auditLogService.logAdminAction(
                admin.getId(), admin.getEmail(),
                "SUPPORT_REQUEST_RESOLVED",
                "support:" + requestNo,
                answer);
        eventPublisher.publishEvent(new SupportRequestResolvedEvent(id, requestNo, userId));
        log.info("Admin {} resolved support request {}", admin.getId(), requestNo);
        return getDetail(id);
    }

    /** Summaries with their latest task, task refs loaded in one query. */
    @Transactional(readOnly = true)
    public List<AdminSupportRequestSummaryDto> toSummaries(List<SupportRequest> requests) {
        if (requests.isEmpty()) {
            return List.of();
        }
        Map<String, AdminTaskRefDto> tasks = new HashMap<>();
        adminTaskRepository.findByReference(AdminTaskService.REF_SUPPORT,
                        requests.stream().map(r -> String.valueOf(r.getId())).toList())
                .forEach(t -> tasks.putIfAbsent(t.getReferenceId(), AdminTaskService.toRef(t)));
        return requests.stream()
                .map(r -> AdminViewMapper.toSupportSummary(r, tasks.get(String.valueOf(r.getId()))))
                .toList();
    }

    /**
     * Task creation runs after the request commits; if it failed, the request would have no task and nobody
     * would be routed to it. This sweep opens the missing task instead of letting the request sit unseen.
     * No surrounding transaction: each task opens in its own ({@code AdminTaskService}), so one failure stays local.
     */
    @Scheduled(fixedDelayString = "${app.admin.assignment.support-reconcile-interval:PT5M}")
    @SchedulerLock(name = "adminSupportTaskReconcile", lockAtMostFor = "PT4M", lockAtLeastFor = "PT30S")
    public void reconcileMissingTasks() {
        List<SupportRequest> open;
        try {
            open = entityManager.createQuery(
                            "SELECT r FROM SupportRequest r LEFT JOIN FETCH r.order LEFT JOIN FETCH r.payment "
                                    + "LEFT JOIN FETCH r.sanction WHERE r.status <> :resolved "
                                    + "AND r.createdAt < :before AND NOT EXISTS (SELECT 1 FROM AdminTask t "
                                    + "WHERE t.referenceType = :ref AND t.referenceId = CAST(r.id AS string))",
                            SupportRequest.class)
                    .setParameter("resolved", SupportRequestStatus.RESOLVED)
                    .setParameter("before", LocalDateTime.now().minusMinutes(1))
                    .setParameter("ref", AdminTaskService.REF_SUPPORT)
                    .setMaxResults(RECONCILE_BATCH)
                    .getResultList();
        } catch (Exception e) {
            log.warn("Support request task reconciliation query failed: {}", e.getMessage());
            return;
        }
        // One bad row must not keep every later request without a task.
        for (SupportRequest r : open) {
            try {
                adminTaskService.createSupportTask(r.getId(), r.getRequestNo(), subjectLabel(r), r.getCategory().name(),
                        r.getCreatedAt().plus(assignmentProperties.getSupportResponseWindow()));
                log.warn("Opened missing admin task for support request {}", r.getRequestNo());
            } catch (Exception e) {
                log.warn("Could not open the missing task for support request {}: {}", r.getRequestNo(), e.getMessage());
            }
        }
    }

    /** Same label the submit event uses: the order no, the appealed sanction no or the payment reference. */
    static String subjectLabel(SupportRequest r) {
        if (r.getSanction() != null) {
            return "sanction:" + r.getSanction().getSanctionNo();
        }
        if (r.getOrder() != null) {
            return r.getOrder().getOrderNumber();
        }
        return r.getPayment() != null ? "payment:" + r.getPayment().getId() : r.getRequestNo();
    }

    /** Help-request SLA: overdue support tasks are raised to URGENT once and unclaimed ones re-routed. */
    @Scheduled(fixedDelayString = "${app.admin.assignment.support-escalation-interval:PT5M}")
    @SchedulerLock(name = "adminSupportSlaEscalation", lockAtMostFor = "PT4M", lockAtLeastFor = "PT30S")
    public void escalateOverdue() {
        try {
            adminTaskService.escalateOverdueSupportTasks(LocalDateTime.now());
        } catch (Exception e) {
            log.warn("Support SLA escalation failed: {}", e.getMessage());
        }
    }

    /** Exposed for the user detail view. */
    @Transactional(readOnly = true)
    public long countOpen() {
        return supportRequestRepository.countByStatusIn(SupportRequestValidator.OPEN_STATUSES);
    }
}
