package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.*;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.mapper.AdminViewMapper;
import com.serhat.secondhand.admin.repository.AdminTaskRepository;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.chat.entity.Message;
import com.serhat.secondhand.complaint.AppealStatus;
import com.serhat.secondhand.complaint.Complaint;
import com.serhat.secondhand.complaint.ComplaintStatus;
import com.serhat.secondhand.complaint.PenaltyAction;
import com.serhat.secondhand.complaint.application.event.AppealReviewedEvent;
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
import com.serhat.secondhand.user.domain.entity.User;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Admin complaint and appeal handling: list, full case file, sanction ladder decisions and appeal decisions.
 * Admin decisions publish the same {@link ComplaintReviewedEvent} / {@link AppealReviewedEvent} as Aura, so
 * users get the same notifications and emails whoever decided.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AdminModerationService {

    private static final int HISTORY_LIMIT = 15;

    private final ComplaintRepository complaintRepository;
    private final SanctionExecutor sanctionExecutor;
    private final SanctionPolicy sanctionPolicy;
    private final ComplaintReviewQueue complaintReviewQueue;
    private final ComplaintModerationProperties moderationProperties;
    private final ApplicationEventPublisher eventPublisher;
    private final AuditLogService auditLogService;
    private final AdminTaskService adminTaskService;
    private final AdminTaskRepository adminTaskRepository;
    private final AdminAuditTrailService auditTrailService;
    private final AdminSanctionService adminSanctionService;

    @PersistenceContext
    private EntityManager entityManager;

    /** Complaints still waiting for a decision; the dashboard count and the {@code open} list filter share it. */
    public static final List<ComplaintStatus> OPEN_COMPLAINT_STATUSES =
            List.of(ComplaintStatus.PENDING, ComplaintStatus.INVESTIGATING);

    /** {@code openOnly} narrows to {@link #OPEN_COMPLAINT_STATUSES} and is ignored when a single status is given. */
    public record ComplaintFilter(ComplaintStatus status, boolean openOnly, Long userId, UUID listingId) {
    }

    @Transactional(readOnly = true)
    public Page<AdminComplaintSummaryDto> listComplaints(ComplaintFilter filter, int page, int size) {
        Pageable pageable = PageRequests.of(page, size);
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        Map<String, Object> params = new HashMap<>();
        if (filter.status() != null) {
            where.append(" AND c.status = :status");
            params.put("status", filter.status());
        } else if (filter.openOnly()) {
            where.append(" AND c.status IN :openStatuses");
            params.put("openStatuses", OPEN_COMPLAINT_STATUSES);
        }
        if (filter.userId() != null) {
            where.append(" AND (c.complainedUser.id = :userId OR c.complainer.id = :userId)");
            params.put("userId", filter.userId());
        }
        if (filter.listingId() != null) {
            where.append(" AND c.listing.id = :listingId");
            params.put("listingId", filter.listingId());
        }

        TypedQuery<Complaint> dataQuery = entityManager.createQuery(
                "SELECT c FROM Complaint c LEFT JOIN FETCH c.complainer LEFT JOIN FETCH c.complainedUser LEFT JOIN FETCH c.listing"
                        + where + " ORDER BY c.createdAt DESC",
                Complaint.class);
        TypedQuery<Long> countQuery = entityManager.createQuery(
                "SELECT COUNT(c) FROM Complaint c" + where, Long.class);
        params.forEach((k, v) -> {
            dataQuery.setParameter(k, v);
            countQuery.setParameter(k, v);
        });
        dataQuery.setFirstResult((int) pageable.getOffset());
        dataQuery.setMaxResults(pageable.getPageSize());

        List<Complaint> complaints = dataQuery.getResultList();
        Map<String, AdminTaskRefDto> tasks = taskRefs(AdminTaskService.REF_COMPLAINT,
                complaints.stream().map(Complaint::getId).toList());
        List<AdminComplaintSummaryDto> content = complaints.stream()
                .map(c -> toComplaintSummaryDto(c, tasks.get(c.getId())))
                .toList();
        return new PageImpl<>(content, pageable, countQuery.getSingleResult());
    }

    @Transactional(readOnly = true)
    public AdminComplaintCaseDto getComplaintCase(String complaintId) {
        Complaint c = findWithDetails(complaintId);
        Duration sla = moderationProperties.getReview().getAppealAdminReviewWindow();
        AdminTaskRefDto complaintTask = adminTaskService.findTaskRef(AdminTaskService.REF_COMPLAINT, complaintId).orElse(null);
        AdminTaskRefDto appealTask = adminTaskService.findTaskRef(AdminTaskService.REF_APPEAL, complaintId).orElse(null);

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
                c.getAppealStatus() != AppealStatus.NONE ? toAppealDto(c, sla, appealTask) : null,
                complaintTask,
                appealTask,
                buildLadder(c),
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
        adminTaskService.ensureNotHeldByOther(AdminTaskService.REF_COMPLAINT, complaintId, admin);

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

        return toComplaintSummaryDto(complaint,
                adminTaskService.findTaskRef(AdminTaskService.REF_COMPLAINT, complaintId).orElse(null));
    }

    @Transactional(readOnly = true)
    public Page<AdminAppealSummaryDto> listAppeals(AppealStatus status, Long userId, int page, int size) {
        Pageable pageable = PageRequests.of(page, size);
        Duration sla = moderationProperties.getReview().getAppealAdminReviewWindow();
        StringBuilder where = new StringBuilder(status != null
                ? " WHERE c.appealStatus = :status"
                : " WHERE c.appealStatus <> com.serhat.secondhand.complaint.AppealStatus.NONE");
        Map<String, Object> params = new HashMap<>();
        if (status != null) {
            params.put("status", status);
        }
        if (userId != null) {
            where.append(" AND c.complainedUser.id = :userId");
            params.put("userId", userId);
        }

        TypedQuery<Complaint> dataQuery = entityManager.createQuery(
                "SELECT c FROM Complaint c LEFT JOIN FETCH c.complainedUser LEFT JOIN FETCH c.complainer LEFT JOIN FETCH c.listing"
                        + where + " ORDER BY c.appealSubmittedAt ASC, c.createdAt DESC",
                Complaint.class);
        TypedQuery<Long> countQuery = entityManager.createQuery(
                "SELECT COUNT(c) FROM Complaint c" + where, Long.class);
        params.forEach((k, v) -> {
            dataQuery.setParameter(k, v);
            countQuery.setParameter(k, v);
        });
        dataQuery.setFirstResult((int) pageable.getOffset());
        dataQuery.setMaxResults(pageable.getPageSize());

        List<Complaint> complaints = dataQuery.getResultList();
        Map<String, AdminTaskRefDto> tasks = taskRefs(AdminTaskService.REF_APPEAL,
                complaints.stream().map(Complaint::getId).toList());
        List<AdminAppealSummaryDto> content = complaints.stream()
                .map(c -> toAppealDto(c, sla, tasks.get(c.getId())))
                .toList();
        return new PageImpl<>(content, pageable, countQuery.getSingleResult());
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
        adminTaskService.ensureNotHeldByOther(AdminTaskService.REF_APPEAL, complaintId, admin);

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

        return toAppealDto(complaint, moderationProperties.getReview().getAppealAdminReviewWindow(),
                adminTaskService.findTaskRef(AdminTaskService.REF_APPEAL, complaintId).orElse(null));
    }

    private Complaint findWithDetails(String complaintId) {
        return complaintRepository.findByIdWithDetails(complaintId)
                .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_COMPLAINT_NOT_FOUND));
    }

    private AdminSanctionLadderDto buildLadder(Complaint complaint) {
        User target = complaint.getComplainedUser();
        LocalDateTime now = LocalDateTime.now();
        int effectiveWarnings = sanctionPolicy.effectiveWarnings(target, now);
        long upheldCount = complaintRepository.countUpheldAgainst(target.getId());
        long priorTempBans = complaintRepository.countPenaltiesAgainst(target.getId(), PenaltyAction.TEMP_BAN_7_DAYS);
        boolean listingComplaint = complaint.getListing() != null;

        SanctionDecision decision = sanctionPolicy.recommendNextStep(effectiveWarnings, priorTempBans, listingComplaint);
        var rules = moderationProperties.getReview();

        List<AdminComplaintHistoryItemDto> history = complaintRepository
                .findHistoryByComplainedUserId(target.getId(), PageRequests.of(0, HISTORY_LIMIT))
                .stream()
                .map(h -> new AdminComplaintHistoryItemDto(
                        h.getId(),
                        h.getReason(),
                        h.getStatus(),
                        h.getViolationCategory(),
                        h.getPenaltyAction(),
                        h.getAppealStatus(),
                        h.getCreatedAt(),
                        h.getResolvedAt()))
                .toList();

        return new AdminSanctionLadderDto(
                effectiveWarnings,
                upheldCount,
                priorTempBans,
                rules.getWarningEscalationThreshold(),
                rules.getTempBansBeforePermBan(),
                decision.penalty(),
                buildExplanation(decision, effectiveWarnings, priorTempBans, rules),
                history);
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

    private Map<String, AdminTaskRefDto> taskRefs(String referenceType, List<String> complaintIds) {
        if (complaintIds.isEmpty()) {
            return Map.of();
        }
        Map<String, AdminTaskRefDto> refs = new HashMap<>();
        adminTaskRepository.findByReference(referenceType, complaintIds)
                .forEach(t -> refs.putIfAbsent(t.getReferenceId(), AdminTaskService.toRef(t)));
        return refs;
    }

    private static AdminComplaintSummaryDto toComplaintSummaryDto(Complaint c, AdminTaskRefDto task) {
        return new AdminComplaintSummaryDto(
                c.getId(),
                c.getComplainer() != null ? c.getComplainer().getId() : null,
                c.getComplainer() != null ? c.getComplainer().getEmail() : null,
                c.getComplainedUser() != null ? c.getComplainedUser().getId() : null,
                c.getComplainedUser() != null ? c.getComplainedUser().getEmail() : null,
                c.getListing() != null,
                c.getListing() != null ? c.getListing().getId() : null,
                c.getListing() != null ? c.getListing().getListingNo() : null,
                c.getListing() != null ? c.getListing().getTitle() : null,
                c.getReportedMessageId() != null,
                c.getReason(),
                c.getDescription(),
                c.getStatus(),
                c.getViolationCategory(),
                c.getPenaltyAction(),
                c.getAiConfidenceScore(),
                c.getAppealStatus(),
                c.getAdminNotes(),
                c.getCreatedAt(),
                c.getAiReviewedAt(),
                task
        );
    }

    private static AdminAppealSummaryDto toAppealDto(Complaint c, Duration sla, AdminTaskRefDto task) {
        LocalDateTime aiFallbackAt = c.getAppealSubmittedAt() != null ? c.getAppealSubmittedAt().plus(sla) : null;
        return new AdminAppealSummaryDto(
                c.getId(),
                c.getComplainedUser() != null ? c.getComplainedUser().getId() : null,
                c.getComplainedUser() != null ? c.getComplainedUser().getEmail() : null,
                c.getComplainer() != null ? c.getComplainer().getId() : null,
                c.getComplainer() != null ? c.getComplainer().getEmail() : null,
                c.getReason(),
                c.getDescription(),
                c.getListing() != null ? c.getListing().getId() : null,
                c.getListing() != null ? c.getListing().getListingNo() : null,
                c.getListing() != null ? c.getListing().getTitle() : null,
                c.getViolationCategory(),
                c.getPenaltyAction(),
                c.getAdminNotes(),
                c.getResolvedAt(),
                c.getAppealStatus(),
                c.getAppealReason(),
                c.getAppealDecisionNotes(),
                c.getAppealSubmittedAt(),
                aiFallbackAt,
                c.getAppealReviewedAt(),
                task
        );
    }

    private static String buildExplanation(
            SanctionDecision decision,
            int effectiveWarnings,
            long priorTempBans,
            ComplaintModerationProperties.Review rules) {
        return switch (decision.penalty()) {
            case PERM_BAN -> String.format(
                    "Kullanıcının %d önceki geçici uzaklaştırması (eşik: %d) bulunduğu için ceza katmanı kalıcı yasaklama öneriyor.",
                    priorTempBans, rules.getTempBansBeforePermBan());
            case TEMP_BAN_7_DAYS -> String.format(
                    "Kullanıcının %d aktif uyarısı (eşik: %d) bulunduğu için ceza katmanı 7 günlük geçici uzaklaştırma öneriyor.",
                    effectiveWarnings, rules.getWarningEscalationThreshold());
            case LISTING_SUSPENDED ->
                    "İlan bazlı şikayet ve aktif uyarı eşiği altında olduğu için ceza katmanı ilanın askıya alınmasını öneriyor.";
            case WARNING -> String.format(
                    "Kullanıcının %d aktif uyarısı (eşik: %d) bulunduğu için sıradaki adım uyarı olarak hesaplandı.",
                    effectiveWarnings, rules.getWarningEscalationThreshold());
            case NONE -> "Ceza gerektirmeyen durum.";
        };
    }

    private void removeComplaintFromRedisAfterCommit(String complaintId) {
        runAfterCommit(() -> complaintReviewQueue.remove(complaintId), "complaint", complaintId);
    }

    private void removeAppealFromRedisAfterCommit(String complaintId) {
        runAfterCommit(() -> complaintReviewQueue.removeAppeal(complaintId), "appeal", complaintId);
    }

    private void runAfterCommit(Runnable action, String kind, String complaintId) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    try {
                        action.run();
                    } catch (Exception e) {
                        log.warn("Failed to remove resolved {} {} from Redis queue: {}", kind, complaintId, e.getMessage());
                    }
                }
            });
        } else {
            action.run();
        }
    }
}
