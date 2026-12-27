package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminComplaintActionRequest;
import com.serhat.secondhand.admin.dto.AdminComplaintCaseDto;
import com.serhat.secondhand.admin.dto.AdminComplaintSummaryDto;
import com.serhat.secondhand.admin.dto.AdminListingRefDto;
import com.serhat.secondhand.admin.dto.AdminReportedMessageDto;
import com.serhat.secondhand.admin.dto.AdminTaskRefDto;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.mapper.AdminComplaintMapper;
import com.serhat.secondhand.admin.mapper.AdminViewMapper;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.chat.entity.Message;
import com.serhat.secondhand.complaint.AppealStatus;
import com.serhat.secondhand.complaint.Complaint;
import com.serhat.secondhand.complaint.ComplaintStatus;
import com.serhat.secondhand.complaint.PenaltyAction;
import com.serhat.secondhand.complaint.application.event.ComplaintReviewedEvent;
import com.serhat.secondhand.complaint.config.ComplaintModerationProperties;
import com.serhat.secondhand.complaint.queue.ComplaintReviewQueue;
import com.serhat.secondhand.complaint.repository.ComplaintRepository;
import com.serhat.secondhand.complaint.review.SanctionDecision;
import com.serhat.secondhand.complaint.review.SanctionExecutor;
import com.serhat.secondhand.complaint.review.SanctionPolicy;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.dto.PageRequests;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.util.AfterCommit;
import com.serhat.secondhand.user.domain.entity.User;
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
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Admin complaint handling: list, full case file and sanction ladder decisions. Appeals are in
 * {@link AdminAppealService}. A decision publishes the same {@link ComplaintReviewedEvent} as Aura, so users get
 * the same notifications and emails whoever decided.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AdminComplaintService {

    /** Complaints still waiting for a decision, as the {@code open} list filter shows them. */
    public static final List<ComplaintStatus> OPEN_COMPLAINT_STATUSES =
            List.of(ComplaintStatus.PENDING, ComplaintStatus.INVESTIGATING);

    /** {@code openOnly} narrows to {@link #OPEN_COMPLAINT_STATUSES} and is ignored when a single status is given. */
    public record ComplaintFilter(ComplaintStatus status, boolean openOnly, Long userId, UUID listingId) {
    }

    private final ComplaintRepository complaintRepository;
    private final SanctionExecutor sanctionExecutor;
    private final SanctionPolicy sanctionPolicy;
    private final ComplaintReviewQueue complaintReviewQueue;
    private final ComplaintModerationProperties moderationProperties;
    private final ApplicationEventPublisher eventPublisher;
    private final AuditLogService auditLogService;
    private final AdminTaskService adminTaskService;
    private final AdminTaskQueryService adminTaskQueryService;
    private final AdminAuditTrailService auditTrailService;
    private final AdminSanctionService adminSanctionService;
    private final AdminSanctionLadderAssembler ladderAssembler;

    @PersistenceContext
    private EntityManager entityManager;

    @Transactional(readOnly = true)
    public Page<AdminComplaintSummaryDto> listComplaints(ComplaintFilter filter, int page, int size) {
        Pageable pageable = PageRequests.of(page, size);
        AdminPageQuery query = new AdminPageQuery();
        if (filter.status() != null) {
            query.and("c.status = :status");
            query.param("status", filter.status());
        } else if (filter.openOnly()) {
            query.and("c.status IN :openStatuses");
            query.param("openStatuses", OPEN_COMPLAINT_STATUSES);
        }
        if (filter.userId() != null) {
            query.and("(c.complainedUser.id = :userId OR c.complainer.id = :userId)");
            query.param("userId", filter.userId());
        }
        query.andEquals("c.listing.id", "listingId", filter.listingId());

        return query.fetch(entityManager, Complaint.class,
                "SELECT c FROM Complaint c LEFT JOIN FETCH c.complainer LEFT JOIN FETCH c.complainedUser LEFT JOIN FETCH c.listing",
                "SELECT COUNT(c) FROM Complaint c", "ORDER BY c.createdAt DESC", pageable, complaints -> {
                    Map<String, AdminTaskRefDto> tasks = adminTaskQueryService.findTaskRefs(AdminTaskReferences.REF_COMPLAINT,
                            complaints.stream().map(Complaint::getId).toList());
                    return complaints.stream().map(c -> AdminComplaintMapper.toSummary(c, tasks.get(c.getId()))).toList();
                });
    }

    @Transactional(readOnly = true)
    public AdminComplaintCaseDto getComplaintCase(String complaintId) {
        Complaint c = findWithDetails(complaintId);
        Duration sla = moderationProperties.getReview().getAppealAdminReviewWindow();
        AdminTaskRefDto complaintTask = adminTaskQueryService.findTaskRef(AdminTaskReferences.REF_COMPLAINT, complaintId).orElse(null);
        AdminTaskRefDto appealTask = adminTaskQueryService.findTaskRef(AdminTaskReferences.REF_APPEAL, complaintId).orElse(null);

        AdminListingRefDto listing = c.getListing() == null ? null : new AdminListingRefDto(
                c.getListing().getId(),
                c.getListing().getListingNo(),
                c.getListing().getTitle(),
                c.getListing().getListingType(),
                c.getListing().getStatus(),
                c.getListing().getSeller() != null ? c.getListing().getSeller().getId() : null);

        return new AdminComplaintCaseDto(
                c.getId(),
                c.getStatus(),
                c.getReason(),
                c.getDescription(),
                c.getCreatedAt(),
                c.getEligibleForReviewAt(),
                c.getResolvedAt(),
                c.getAdminNotes(),
                AdminViewMapper.toUserRef(c.getComplainer()),
                AdminViewMapper.toUserRef(c.getComplainedUser()),
                listing,
                c.getChatRoomId(),
                loadReportedMessage(c.getReportedMessageId()),
                c.getEvidenceImageUrls() != null ? List.copyOf(c.getEvidenceImageUrls()) : List.of(),
                c.getViolationCategory(),
                c.getPenaltyAction(),
                c.getAiConfidenceScore(),
                c.getAiReviewedAt(),
                c.isBadFaithReport(),
                c.getComplainerPenaltyAction(),
                c.getAppealStatus() != AppealStatus.NONE ? AdminComplaintMapper.toAppeal(c, sla, appealTask) : null,
                complaintTask,
                appealTask,
                ladderAssembler.build(c),
                adminSanctionService.forComplaint(complaintId),
                auditTrailService.forComplaint(complaintId)
        );
    }

    /**
     * Applies the next sanction ladder step (or dismisses) for an open complaint, closes its task as the deciding
     * admin and removes it from the Aura queue after commit.
     */
    @Transactional
    public AdminComplaintSummaryDto applyNextStep(
            String complaintId,
            AdminComplaintActionRequest request,
            AdminAccount admin) {
        Complaint complaint = findWithDetails(complaintId);
        if (complaint.getStatus() == ComplaintStatus.RESOLVED || complaint.getStatus() == ComplaintStatus.DISMISSED) {
            throw new BusinessException(AdminErrorCodes.ADMIN_COMPLAINT_ALREADY_CLOSED);
        }
        adminTaskService.ensureNotHeldByOther(AdminTaskReferences.REF_COMPLAINT, complaintId, admin);

        LocalDateTime now = LocalDateTime.now();
        String reason = request.reason().trim();
        boolean dismiss = Boolean.TRUE.equals(request.dismiss());
        User target = complaint.getComplainedUser();

        PenaltyAction appliedPenalty;
        LocalDateTime bannedUntil = null;
        if (dismiss) {
            appliedPenalty = PenaltyAction.NONE;
            complaint.setStatus(ComplaintStatus.DISMISSED);
            complaint.setPenaltyAction(PenaltyAction.NONE);
        } else {
            int effectiveWarnings = sanctionPolicy.effectiveWarnings(target, now);
            long priorTempBans = complaintRepository.countPenaltiesAgainst(target.getId(), PenaltyAction.TEMP_BAN_7_DAYS);
            boolean listingComplaint = complaint.getListing() != null;

            SanctionDecision decision = sanctionPolicy.recommendNextStep(effectiveWarnings, priorTempBans, listingComplaint);
            appliedPenalty = decision.penalty();
            bannedUntil = sanctionExecutor.apply(complaint, appliedPenalty, effectiveWarnings, reason, now);
            complaint.setStatus(ComplaintStatus.RESOLVED);
            complaint.setPenaltyAction(appliedPenalty);
        }

        complaint.setResolvedAt(now);
        complaint.setAdminNotes(reason);
        complaintRepository.save(complaint);

        adminTaskService.closeComplaintTaskByAdmin(complaintId, admin, reason);
        removeComplaintFromRedisAfterCommit(complaintId);

        auditLogService.logAdminAction(
                admin.getId(),
                admin.getEmail(),
                dismiss ? "COMPLAINT_DISMISSED" : "COMPLAINT_SANCTION_" + appliedPenalty.name(),
                "complaint:" + complaintId,
                reason);

        // Same event as an Aura decision: notifies both parties and emails them.
        eventPublisher.publishEvent(new ComplaintReviewedEvent(
                complaintId,
                complaint.getComplainer(),
                target,
                complaint.getListing() != null ? complaint.getListing().getTitle() : AdminViewMapper.fullName(target),
                complaint.getListing() != null ? complaint.getListing().getTitle() : null,
                complaint.getStatus(),
                appliedPenalty,
                complaint.getViolationCategory(),
                reason,
                now,
                bannedUntil,
                target.getWarningCount() == null ? 0 : target.getWarningCount(),
                PenaltyAction.NONE,
                null));

        log.info("Admin {} resolved complaint {} via ladder: dismiss={}, penalty={}",
                admin.getId(), complaintId, dismiss, appliedPenalty);

        return AdminComplaintMapper.toSummary(complaint,
                adminTaskQueryService.findTaskRef(AdminTaskReferences.REF_COMPLAINT, complaintId).orElse(null));
    }

    private Complaint findWithDetails(String complaintId) {
        return complaintRepository.findByIdWithDetails(complaintId)
                .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_COMPLAINT_NOT_FOUND));
    }

    private AdminReportedMessageDto loadReportedMessage(Long messageId) {
        if (messageId == null) {
            return null;
        }
        List<Message> found = entityManager.createQuery(
                        "SELECT m FROM Message m LEFT JOIN FETCH m.sender WHERE m.id = :id", Message.class)
                .setParameter("id", messageId)
                .getResultList();
        if (found.isEmpty()) {
            return new AdminReportedMessageDto(messageId, null, null, null, null, false);
        }
        Message m = found.get(0);
        return new AdminReportedMessageDto(
                m.getId(),
                m.getContent(),
                m.getSender() != null ? m.getSender().getId() : null,
                m.getSender() != null ? m.getSender().getEmail() : null,
                m.getCreatedAt(),
                m.isRemovedByModeration());
    }

    private void removeComplaintFromRedisAfterCommit(String complaintId) {
        AfterCommit.runOrLog("remove resolved complaint " + complaintId + " from the review queue",
                () -> complaintReviewQueue.remove(complaintId));
    }
}
