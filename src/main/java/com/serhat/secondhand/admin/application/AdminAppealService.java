package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminAppealDecisionRequest;
import com.serhat.secondhand.admin.dto.AdminAppealSummaryDto;
import com.serhat.secondhand.admin.dto.AdminTaskRefDto;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.mapper.AdminComplaintMapper;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.complaint.AppealStatus;
import com.serhat.secondhand.complaint.Complaint;
import com.serhat.secondhand.complaint.application.event.AppealReviewedEvent;
import com.serhat.secondhand.complaint.config.ComplaintModerationProperties;
import com.serhat.secondhand.complaint.queue.ComplaintReviewQueue;
import com.serhat.secondhand.complaint.repository.ComplaintRepository;
import com.serhat.secondhand.complaint.review.SanctionExecutor;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.dto.PageRequests;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.util.AfterCommit;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Map;

/**
 * Admin appeal handling: the appeal queue and the decision on one appeal. A decision publishes the same
 * {@link AppealReviewedEvent} as Aura, so users get the same notifications and emails whoever decided.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AdminAppealService {

    private final ComplaintRepository complaintRepository;
    private final SanctionExecutor sanctionExecutor;
    private final ComplaintReviewQueue complaintReviewQueue;
    private final ComplaintModerationProperties moderationProperties;
    private final ApplicationEventPublisher eventPublisher;
    private final AuditLogService auditLogService;
    private final AdminTaskService adminTaskService;
    private final AdminTaskQueryService adminTaskQueryService;

    @PersistenceContext
    private EntityManager entityManager;

    @Transactional(readOnly = true)
    public Page<AdminAppealSummaryDto> listAppeals(AppealStatus status, Long userId, int page, int size) {
        Pageable pageable = PageRequests.of(page, size);
        Duration sla = moderationProperties.getReview().getAppealAdminReviewWindow();
        AdminPageQuery query = new AdminPageQuery();
        if (status == null) {
            query.and("c.appealStatus <> com.serhat.secondhand.complaint.AppealStatus.NONE");
        }
        query.andEquals("c.appealStatus", "status", status);
        query.andEquals("c.complainedUser.id", "userId", userId);

        return query.fetch(entityManager, Complaint.class,
                "SELECT c FROM Complaint c LEFT JOIN FETCH c.complainedUser LEFT JOIN FETCH c.complainer LEFT JOIN FETCH c.listing",
                "SELECT COUNT(c) FROM Complaint c", "ORDER BY c.appealSubmittedAt ASC, c.createdAt DESC", pageable, complaints -> {
                    Map<String, AdminTaskRefDto> tasks = adminTaskQueryService.findTaskRefs(AdminTaskReferences.REF_APPEAL,
                            complaints.stream().map(Complaint::getId).toList());
                    return complaints.stream().map(c -> AdminComplaintMapper.toAppeal(c, sla, tasks.get(c.getId()))).toList();
                });
    }

    /**
     * Resolves a PENDING appeal manually before the 2-hour AI fallback window expires (or before Aura claims it).
     * Removes the appeal from Redis {@code COMPLAINT_APPEAL_QUEUE} after commit so Aura AI never re-processes it.
     */
    @Transactional
    public AdminAppealSummaryDto decideAppeal(String complaintId, AdminAppealDecisionRequest request, AdminAccount admin) {
        if (request.decision() != AppealStatus.APPROVED && request.decision() != AppealStatus.REJECTED) {
            throw new BusinessException(AdminErrorCodes.ADMIN_INVALID_APPEAL_DECISION);
        }
        Complaint complaint = findWithDetails(complaintId);
        if (complaint.getAppealStatus() != AppealStatus.PENDING) {
            throw new BusinessException(AdminErrorCodes.ADMIN_APPEAL_NOT_PENDING);
        }
        adminTaskService.ensureNotHeldByOther(AdminTaskReferences.REF_APPEAL, complaintId, admin);

        LocalDateTime now = LocalDateTime.now();
        String reason = request.reason().trim();
        boolean reversed = request.decision() == AppealStatus.APPROVED && sanctionExecutor.reverse(complaint, now);

        complaint.setAppealStatus(request.decision());
        complaint.setAppealReviewedAt(now);
        complaint.setAppealDecisionNotes(reason);
        complaintRepository.save(complaint);

        adminTaskService.closeAppealTaskByAdmin(complaintId, admin, reason);

        eventPublisher.publishEvent(new AppealReviewedEvent(
                complaintId,
                complaint.getComplainedUser(),
                request.decision(),
                complaint.getPenaltyAction(),
                reversed,
                reason));

        removeAppealFromRedisAfterCommit(complaintId);

        auditLogService.logAdminAction(
                admin.getId(), admin.getEmail(),
                "APPEAL_" + request.decision().name(),
                "complaint:" + complaintId,
                reason);

        log.info("Admin {} decided appeal of complaint {}: outcome={}, reversed={}",
                admin.getId(), complaintId, request.decision(), reversed);

        return AdminComplaintMapper.toAppeal(complaint, moderationProperties.getReview().getAppealAdminReviewWindow(),
                adminTaskQueryService.findTaskRef(AdminTaskReferences.REF_APPEAL, complaintId).orElse(null));
    }

    private Complaint findWithDetails(String complaintId) {
        return complaintRepository.findByIdWithDetails(complaintId)
                .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_COMPLAINT_NOT_FOUND));
    }

    private void removeAppealFromRedisAfterCommit(String complaintId) {
        AfterCommit.runOrLog("remove resolved appeal " + complaintId + " from the review queue",
                () -> complaintReviewQueue.removeAppeal(complaintId));
    }
}
