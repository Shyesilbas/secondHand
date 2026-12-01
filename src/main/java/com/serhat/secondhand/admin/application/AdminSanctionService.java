package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.config.AdminSanctionProperties;
import com.serhat.secondhand.admin.dto.AdminSanctionDecisionRequest;
import com.serhat.secondhand.admin.dto.AdminSanctionRecommendationDto;
import com.serhat.secondhand.admin.dto.AdminSanctionStatsDto;
import com.serhat.secondhand.admin.policy.SanctionEscalationPolicy;
import com.serhat.secondhand.admin.policy.SanctionEscalationPolicy.Recommendation;
import com.serhat.secondhand.core.util.SearchText;
import com.serhat.secondhand.core.dto.PageRequests;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import com.serhat.secondhand.admin.dto.AdminSanctionDto;
import com.serhat.secondhand.admin.dto.AdminSanctionLiftRequest;
import com.serhat.secondhand.admin.dto.AdminSanctionRequest;
import com.serhat.secondhand.admin.dto.AdminSanctionUpdateRequest;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.mapper.AdminViewMapper;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.admin.validator.AdminSanctionValidator;
import com.serhat.secondhand.auth.application.AccessRevocationService;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.listing.application.common.ListingModerationService;
import com.serhat.secondhand.user.application.UserSanctionService;
import com.serhat.secondhand.user.application.UserSanctionService.SanctionCommand;
import com.serhat.secondhand.user.application.event.UserBannedEvent;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionSource;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;
import lombok.RequiredArgsConstructor;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/**
 * Admin side of sanctions. Records live in {@code UserSanctionService}; this service validates the
 * request, runs the ban side effects and writes the audit trail.
 * <ul>
 *   <li>{@link SanctionEscalationPolicy} suggests scope and end per reason and repeat offences; the sanction records
 *       the level and whether the admin followed it.</li>
 *   <li>An account block waits for a second admin ({@code app.admin.sanction.second-approval}): it is
 *       stored PENDING_APPROVAL with a HIGH approval task the requester can never take, and starts only on
 *       {@link #approve}. The requester may withdraw it with {@link #reject}.</li>
 *   <li>An account block takes every active listing down, revokes sessions and publishes
 *       {@link UserBannedEvent}, so the order module cancels the user's unshipped sales and refunds
 *       the buyers, the same as a complaint ban.</li>
 *   <li>An action restriction can optionally take the active listings down ({@code suspendActiveListings}).</li>
 *   <li>Lifting never republishes listings; the seller does that (same rule as an approved appeal).</li>
 * </ul>
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AdminSanctionService {

    static final int ENDING_SOON_HOURS = 24;

    private final UserRepository userRepository;
    private final UserSanctionRepository sanctionRepository;
    private final UserSanctionService userSanctionService;
    private final AdminSanctionValidator validator;
    private final ListingModerationService listingModerationService;
    private final AccessRevocationService accessRevocationService;
    private final ApplicationEventPublisher eventPublisher;
    private final AuditLogService auditLogService;
    private final SanctionEscalationPolicy sanctionPolicy;
    private final AdminTaskService adminTaskService;
    private final AdminSanctionProperties properties;

    @PersistenceContext
    private EntityManager entityManager;

    /** Filters of the sanctions overview; every field is optional. */
    public record SanctionFilter(
            SanctionStatus status,
            SanctionSource source,
            SanctionReasonCategory reasonCategory,
            Boolean accountBlock,
            Boolean endingSoon,
            Boolean policyDeviation,
            String query
    ) {
    }

    @Transactional(readOnly = true)
    public List<AdminSanctionDto> history(Long userId) {
        LocalDateTime now = LocalDateTime.now();
        return userSanctionService.history(userId).stream().map(s -> AdminViewMapper.toSanction(s, now)).toList();
    }

    @Transactional(readOnly = true)
    public List<AdminSanctionDto> forComplaint(String complaintId) {
        LocalDateTime now = LocalDateTime.now();
        return sanctionRepository.findByComplaintIdOrderByCreatedAtDesc(complaintId).stream()
                .map(s -> AdminViewMapper.toSanction(s, now)).toList();
    }

    @Transactional(readOnly = true)
    public List<AdminSanctionDto> forSupportRequest(Long supportRequestId) {
        LocalDateTime now = LocalDateTime.now();
        return sanctionRepository.findBySupportRequestIdOrderByCreatedAtDesc(supportRequestId).stream()
                .map(s -> AdminViewMapper.toSanction(s, now)).toList();
    }

    @Transactional(readOnly = true)
    public AdminSanctionRecommendationDto recommend(Long userId, SanctionReasonCategory reasonCategory) {
        if (!userRepository.existsById(userId)) {
            throw new BusinessException(AdminErrorCodes.ADMIN_USER_NOT_FOUND);
        }
        Recommendation r = sanctionPolicy.recommend(userId, reasonCategory, LocalDateTime.now());
        return new AdminSanctionRecommendationDto(r.reasonCategory(), r.actions(), r.accountBlock(), r.durationDays(),
                r.suspendActiveListings(), r.level(), r.priorCount(), r.priorSanctionNos(), r.windowDays(),
                r.requiresApproval());
    }

    /**
     * Search across all users. {@code query} matches the sanction number, the user's email, first name,
     * last name or full name ("Ali Yilmaz"), and a numeric user id, case-insensitively and in part.
     */
    @Transactional(readOnly = true)
    public Page<AdminSanctionDto> search(SanctionFilter filter, int page, int size) {
        Pageable pageable = PageRequests.of(page, size);
        LocalDateTime now = LocalDateTime.now();
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        Map<String, Object> params = new HashMap<>();
        if (filter.status() != null) {
            where.append(" AND s.status = :status");
            params.put("status", filter.status());
        }
        if (filter.source() != null) {
            where.append(" AND s.source = :source");
            params.put("source", filter.source());
        }
        if (filter.reasonCategory() != null) {
            where.append(" AND s.reasonCategory = :reason");
            params.put("reason", filter.reasonCategory());
        }
        if (filter.accountBlock() != null) {
            where.append(" AND s.accountBlock = :accountBlock");
            params.put("accountBlock", filter.accountBlock());
        }
        if (Boolean.TRUE.equals(filter.endingSoon())) {
            where.append(" AND s.status = :activeStatus AND s.endsAt IS NOT NULL AND s.endsAt > :now AND s.endsAt <= :soon");
            params.put("activeStatus", SanctionStatus.ACTIVE);
            params.put("now", now);
            params.put("soon", now.plusHours(ENDING_SOON_HOURS));
        }
        if (Boolean.TRUE.equals(filter.policyDeviation())) {
            where.append(" AND s.policyFollowed = false");
        }
        String q = SearchText.fold(filter.query());
        if (q != null) {
            String like = " LIKE :q" + SearchText.ESCAPE;
            where.append(" AND (LOWER(s.sanctionNo)" + like + " OR LOWER(u.email)" + like
                    + " OR " + SearchText.fullNameSql("u") + like);
            params.put("q", SearchText.containsPattern(q));
            Long id = SearchText.asLong(q);
            if (id != null) {
                where.append(" OR u.id = :userId");
                params.put("userId", id);
            }
            where.append(")");
        }
        TypedQuery<UserSanction> data = entityManager.createQuery(
                "SELECT s FROM UserSanction s JOIN FETCH s.user u" + where
                        + " ORDER BY CASE WHEN s.status = :pendingOrder THEN 0 ELSE 1 END, s.createdAt DESC",
                UserSanction.class);
        TypedQuery<Long> count = entityManager.createQuery(
                "SELECT COUNT(s) FROM UserSanction s JOIN s.user u" + where, Long.class);
        params.forEach((k, v) -> {
            data.setParameter(k, v);
            count.setParameter(k, v);
        });
        data.setParameter("pendingOrder", SanctionStatus.PENDING_APPROVAL);
        data.setFirstResult((int) pageable.getOffset());
        data.setMaxResults(pageable.getPageSize());
        List<AdminSanctionDto> content = data.getResultList().stream()
                .map(s -> AdminViewMapper.toSanction(s, now)).toList();
        return new PageImpl<>(content, pageable, count.getSingleResult());
    }

    @Transactional(readOnly = true)
    public AdminSanctionStatsDto stats() {
        LocalDateTime now = LocalDateTime.now();
        return new AdminSanctionStatsDto(
                sanctionRepository.countByStatus(SanctionStatus.ACTIVE),
                sanctionRepository.countByStatusAndAccountBlockTrue(SanctionStatus.ACTIVE),
                sanctionRepository.countByStatus(SanctionStatus.PENDING_APPROVAL),
                sanctionRepository.countEndingBetween(SanctionStatus.ACTIVE, now, now.plusHours(ENDING_SOON_HOURS)),
                sanctionRepository.countStartedSince(SanctionStatus.PENDING_APPROVAL, SanctionStatus.REJECTED,
                        now.minusDays(7)),
                sanctionRepository.countByLiftedAtGreaterThanEqual(now.minusDays(7)),
                sanctionRepository.countByPolicyFollowedFalseAndCreatedAtGreaterThanEqual(now.minusDays(30)));
    }

    @Transactional
    public AdminSanctionDto apply(Long userId, AdminSanctionRequest request, AdminAccount admin) {
        LocalDateTime now = LocalDateTime.now();
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_USER_NOT_FOUND));
        validator.validateNew(userId, request, now);

        EnumSet<RestrictedAction> actions = request.actions() == null || request.actions().isEmpty()
                ? EnumSet.noneOf(RestrictedAction.class)
                : EnumSet.copyOf(request.actions());
        Recommendation recommendation = sanctionPolicy.recommend(userId, request.reasonCategory(), now);
        SanctionCommand command = new SanctionCommand(
                user,
                actions,
                request.accountBlock(),
                request.endsAt(),
                SanctionSource.ADMIN,
                request.reasonCategory(),
                request.userMessage(),
                request.internalNote(),
                blankToNull(request.complaintId()),
                request.supportRequestId(),
                blankToNull(request.orderNumber()),
                admin.getId(),
                label(admin),
                true);

        boolean needsApproval = sanctionPolicy.requiresApproval(request.accountBlock());
        UserSanction sanction = needsApproval
                ? userSanctionService.propose(command, now)
                : userSanctionService.apply(command, now);
        sanction.setSuspendListings(request.accountBlock() || request.suspendActiveListings());
        sanction.setPolicyLevel(recommendation.level());
        sanction.setPolicyFollowed(SanctionEscalationPolicy.followed(recommendation, actions, request.accountBlock(),
                request.endsAt(), now));

        if (needsApproval) {
            adminTaskService.createSanctionApprovalTask(sanction.getId(), sanction.getSanctionNo(),
                    userLabel(user), request.reasonCategory().name(), admin.getId(),
                    now.plus(properties.getApprovalWindow()));
            audit(admin, "USER_SANCTION_REQUESTED:" + sanction.getSanctionNo(), user, request.internalNote());
        } else {
            startEffects(sanction, user);
            audit(admin, "USER_SANCTION_APPLIED:" + sanction.getSanctionNo(), user, request.internalNote());
        }
        return AdminViewMapper.toSanction(sanction, now);
    }

    /** A second admin approves a pending account block; it starts now and the ban effects run. */
    @Transactional
    public AdminSanctionDto approve(UUID sanctionId, AdminSanctionDecisionRequest request, AdminAccount admin) {
        LocalDateTime now = LocalDateTime.now();
        UserSanction sanction = find(sanctionId);
        validator.requirePending(sanction);
        if (Objects.equals(sanction.getCreatedByAdminId(), admin.getId())) {
            throw new BusinessException(AdminErrorCodes.ADMIN_SANCTION_SELF_APPROVAL);
        }
        if (sanction.getEndsAt() != null && !sanction.getEndsAt().isAfter(now)) {
            throw new BusinessException(AdminErrorCodes.ADMIN_RESTRICTION_END_REQUIRED);
        }
        adminTaskService.ensureNotHeldByOther(AdminTaskService.REF_SANCTION_APPROVAL, sanctionId.toString(), admin);
        userSanctionService.approve(sanction, admin.getId(), label(admin), request.note(), now);
        startEffects(sanction, sanction.getUser());
        adminTaskService.closeSanctionApprovalTaskByAdmin(sanctionId, admin, "Onaylandı: " + request.note().trim());
        audit(admin, "USER_SANCTION_APPROVED:" + sanction.getSanctionNo(), sanction.getUser(), request.note());
        return AdminViewMapper.toSanction(sanction, now);
    }

    /** Turns a pending account block down; the requester may also use this to withdraw it. */
    @Transactional
    public AdminSanctionDto reject(UUID sanctionId, AdminSanctionDecisionRequest request, AdminAccount admin) {
        LocalDateTime now = LocalDateTime.now();
        UserSanction sanction = find(sanctionId);
        validator.requirePending(sanction);
        boolean withdrawal = Objects.equals(sanction.getCreatedByAdminId(), admin.getId());
        if (!withdrawal) {
            adminTaskService.ensureNotHeldByOther(AdminTaskService.REF_SANCTION_APPROVAL, sanctionId.toString(), admin);
        }
        userSanctionService.reject(sanction, admin.getId(), label(admin), request.note(), now);
        adminTaskService.closeSanctionApprovalTaskByAdmin(sanctionId, admin,
                (withdrawal ? "Geri çekildi: " : "Reddedildi: ") + request.note().trim());
        audit(admin, (withdrawal ? "USER_SANCTION_WITHDRAWN:" : "USER_SANCTION_REJECTED:") + sanction.getSanctionNo(),
                sanction.getUser(), request.note());
        return AdminViewMapper.toSanction(sanction, now);
    }

    /** Listing take-down, session revocation and sales cancellation once a sanction starts. */
    private void startEffects(UserSanction sanction, User user) {
        if (sanction.isAccountBlock()) {
            listingModerationService.suspendAllActive(user.getId());
            accessRevocationService.revokeAllAccess(user);
            eventPublisher.publishEvent(new UserBannedEvent(user.getId(), true));
        } else if (sanction.isSuspendListings()) {
            listingModerationService.suspendAllActive(user.getId());
        }
    }

    @Transactional
    public AdminSanctionDto changeEnd(UUID sanctionId, AdminSanctionUpdateRequest request, AdminAccount admin) {
        LocalDateTime now = LocalDateTime.now();
        UserSanction sanction = find(sanctionId);
        validator.validateChange(sanction, request.endsAt(), now);
        userSanctionService.changeEnd(sanction, request.endsAt(), label(admin) + ": " + request.reason().trim(), now);
        audit(admin, "USER_SANCTION_UPDATED:" + sanction.getSanctionNo(), sanction.getUser(), request.reason());
        return AdminViewMapper.toSanction(sanction, now);
    }

    @Transactional
    public AdminSanctionDto lift(UUID sanctionId, AdminSanctionLiftRequest request, AdminAccount admin) {
        LocalDateTime now = LocalDateTime.now();
        UserSanction sanction = find(sanctionId);
        validator.requireActive(sanction);
        userSanctionService.lift(sanction, admin.getId(), label(admin), request.reason(), request.userMessage(), true, now);
        audit(admin, "USER_SANCTION_LIFTED:" + sanction.getSanctionNo(), sanction.getUser(), request.reason());
        return AdminViewMapper.toSanction(sanction, now);
    }

    private UserSanction find(UUID sanctionId) {
        return sanctionRepository.findById(sanctionId)
                .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_SANCTION_NOT_FOUND));
    }

    private void audit(AdminAccount admin, String action, User user, String reason) {
        auditLogService.logAdminAction(admin.getId(), admin.getEmail(), action,
                "user:" + user.getId() + "(" + user.getEmail() + ")", reason == null ? null : reason.trim());
    }

    private static String userLabel(User user) {
        String name = AdminViewMapper.fullName(user);
        return name == null || name.isBlank() ? user.getEmail() : name;
    }

    static String label(AdminAccount admin) {
        return admin.getFullName() + " (" + admin.getAdminNo() + ")";
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /** Stale pending account blocks (end already passed) are rejected by the system and their task closed. */
    @Scheduled(fixedDelayString = "${app.moderation.sanction-expiry-interval:PT1M}")
    @SchedulerLock(name = "adminStalePendingSanctions", lockAtMostFor = "PT50S", lockAtLeastFor = "PT10S")
    @Transactional
    public void rejectStalePending() {
        try {
            for (UserSanction sanction : userSanctionService.rejectStalePending(LocalDateTime.now())) {
                adminTaskService.closeSanctionApprovalTaskBySystem(sanction.getId(), UserSanctionService.STALE_PENDING_NOTE);
                auditLogService.logAdminAction(null, UserSanctionService.SYSTEM_ACTOR, "USER_SANCTION_EXPIRED_PENDING",
                        "sanction:" + sanction.getSanctionNo(), UserSanctionService.STALE_PENDING_NOTE);
                log.info("Stale pending sanction {} rejected by the system", sanction.getSanctionNo());
            }
        } catch (Exception e) {
            log.warn("Stale pending sanction sweep failed: {}", e.getMessage());
        }
    }
}
