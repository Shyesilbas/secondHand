package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.AdminUserDetailDto;
import com.serhat.secondhand.admin.mapper.AdminViewMapper;
import com.serhat.secondhand.admin.dto.AdminUserSummaryDto;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.auth.application.AccessRevocationService;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.dto.PageRequests;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;
import com.serhat.secondhand.core.util.SearchText;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AdminUserService {

    /**
     * JPQL predicate on {@code u}: the user has a sanction that is running now. The dashboard's restricted count
     * uses this same predicate, so the counter and the filtered list always agree. Binds {@code activeSanction}, {@code now}.
     */
    public static final String RESTRICTED_NOW = "EXISTS (SELECT 1 FROM UserSanction rs WHERE rs.user = u "
            + "AND rs.status = :activeSanction AND rs.startsAt <= :now AND (rs.endsAt IS NULL OR rs.endsAt > :now))";

    private final UserRepository userRepository;
    private final AccessRevocationService accessRevocationService;
    private final AuditLogService auditLogService;
    private final AdminAuditTrailService auditTrailService;
    private final AdminSanctionService adminSanctionService;

    @PersistenceContext
    private EntityManager entityManager;

    @Transactional(readOnly = true)
    public Page<AdminUserSummaryDto> listUsers(String query, AccountStatus status, Boolean restricted, int page, int size) {
        Pageable pageable = PageRequests.of(page, size);
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        Map<String, Object> params = new HashMap<>();

        String q = SearchText.fold(query);
        if (q != null) {
            // Email, "first last" (Turkish letters folded), phone, or the numeric user id.
            String like = " LIKE :q" + SearchText.ESCAPE;
            where.append(" AND (LOWER(u.email)" + like + " OR " + SearchText.fullNameSql("u") + like
                    + " OR u.phoneNumber" + like);
            params.put("q", SearchText.containsPattern(q));
            Long id = SearchText.asLong(q);
            if (id != null) {
                where.append(" OR u.id = :userId");
                params.put("userId", id);
            }
            where.append(")");
        }
        if (status != null) {
            where.append(" AND u.accountStatus = :status");
            params.put("status", status);
        }
        if (Boolean.TRUE.equals(restricted)) {
            // Same source as the dashboard counter: a running sanction record (V69), not the users snapshot.
            where.append(" AND " + RESTRICTED_NOW);
            params.put("activeSanction", SanctionStatus.ACTIVE);
            params.put("now", java.time.LocalDateTime.now());
        }

        TypedQuery<User> dataQuery = entityManager.createQuery(
                "SELECT u FROM User u" + where + " ORDER BY u.id DESC", User.class);
        TypedQuery<Long> countQuery = entityManager.createQuery(
                "SELECT COUNT(u) FROM User u" + where, Long.class);
        params.forEach((k, v) -> {
            dataQuery.setParameter(k, v);
            countQuery.setParameter(k, v);
        });

        dataQuery.setFirstResult((int) pageable.getOffset());
        dataQuery.setMaxResults(pageable.getPageSize());

        List<AdminUserSummaryDto> content = new ArrayList<>();
        for (User u : dataQuery.getResultList()) {
            content.add(toDto(u));
        }
        long total = countQuery.getSingleResult();
        return new PageImpl<>(content, pageable, total);
    }

    @Transactional(readOnly = true)
    public AdminUserDetailDto getUserDetail(Long userId) {
        User u = findUserOrThrow(userId);
        return new AdminUserDetailDto(
                toDto(u),
                u.getPhoneNumber(),
                u.getAccountCreationDate(),
                u.getLastLoginDate(),
                u.getLastPenalizedAt(),
                count("SELECT COUNT(l) FROM Listing l WHERE l.seller.id = :id", userId),
                count("SELECT COUNT(l) FROM Listing l WHERE l.seller.id = :id AND l.status = "
                        + "com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus.ACTIVE", userId),
                count("SELECT COUNT(o) FROM Order o WHERE o.user.id = :id", userId),
                count("SELECT COUNT(DISTINCT oi.order.id) FROM OrderItem oi WHERE oi.seller.id = :id", userId),
                count("SELECT COUNT(c) FROM Complaint c WHERE c.complainedUser.id = :id", userId),
                count("SELECT COUNT(c) FROM Complaint c WHERE c.complainedUser.id = :id AND c.status IN ("
                        + "com.serhat.secondhand.complaint.ComplaintStatus.PENDING, "
                        + "com.serhat.secondhand.complaint.ComplaintStatus.INVESTIGATING)", userId),
                count("SELECT COUNT(c) FROM Complaint c WHERE c.complainer.id = :id", userId),
                count("SELECT COUNT(c) FROM Complaint c WHERE c.complainedUser.id = :id AND c.appealStatus = "
                        + "com.serhat.secondhand.complaint.AppealStatus.PENDING", userId),
                count("SELECT COUNT(r) FROM SupportRequest r WHERE r.user.id = :id", userId),
                count("SELECT COUNT(r) FROM SupportRequest r WHERE r.user.id = :id AND r.status <> "
                        + "com.serhat.secondhand.support.entity.SupportRequestStatus.RESOLVED", userId),
                auditTrailService.forUser(userId),
                adminSanctionService.history(userId)
        );
    }

    private long count(String jpql, Long id) {
        Long value = entityManager.createQuery(jpql, Long.class).setParameter("id", id).getSingleResult();
        return value != null ? value : 0L;
    }

    @Transactional
    public void revokeSessions(Long userId, String reason, AdminAccount admin) {
        User target = findUserOrThrow(userId);
        accessRevocationService.revokeAllAccess(target);
        auditLogService.logAdminAction(
                admin.getId(), admin.getEmail(),
                "USER_SESSIONS_REVOKED",
                "user:" + target.getId() + "(" + target.getEmail() + ")",
                reason.trim());
    }

    private User findUserOrThrow(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(AdminErrorCodes.ADMIN_USER_NOT_FOUND));
    }

    static AdminUserSummaryDto toDto(User u) {
        return AdminViewMapper.toUserSummary(u);
    }
}
