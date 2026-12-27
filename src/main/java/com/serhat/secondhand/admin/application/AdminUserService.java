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
import jakarta.persistence.Tuple;
import com.serhat.secondhand.core.util.SearchText;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.Locale;
import java.time.LocalDateTime;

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
        AdminPageQuery filter = new AdminPageQuery();

        String q = SearchText.fold(query);
        if (q != null) {
            // Email, "first last" (Turkish letters folded), phone, or the numeric user id.
            String like = " LIKE :q" + SearchText.ESCAPE;
            StringBuilder match = new StringBuilder("(LOWER(u.email)" + like + " OR " + SearchText.fullNameSql("u") + like
                    + " OR u.phoneNumber" + like);
            filter.param("q", SearchText.containsPattern(q));
            Long id = SearchText.asLong(q);
            if (id != null) {
                match.append(" OR u.id = :userId");
                filter.param("userId", id);
            }
            filter.and(match.append(")").toString());
        }
        filter.andEquals("u.accountStatus", "status", status);
        if (Boolean.TRUE.equals(restricted)) {
            // Same source as the dashboard counter: a running sanction record (V69), not the users snapshot.
            filter.and(RESTRICTED_NOW);
            filter.param("activeSanction", SanctionStatus.ACTIVE);
            filter.param("now", LocalDateTime.now());
        }

        return filter.fetch(entityManager, User.class, "SELECT u FROM User u", "SELECT COUNT(u) FROM User u",
                "ORDER BY u.id DESC", pageable, users -> users.stream().map(AdminUserService::toDto).toList());
    }

    @Transactional(readOnly = true)
    public AdminUserDetailDto getUserDetail(Long userId) {
        User u = findUserOrThrow(userId);
        long[] listings = counts("SELECT COUNT(l), COUNT(CASE WHEN l.status = 'ACTIVE' THEN 1 END) "
                + "FROM Listing l WHERE l.seller.id = :id", userId);
        long[] orders = counts("SELECT COUNT(o) FROM Order o WHERE o.user.id = :id", userId);
        long[] sales = counts("SELECT COUNT(DISTINCT oi.order.id) FROM OrderItem oi WHERE oi.seller.id = :id", userId);
        long[] complaintsAbout = counts("SELECT COUNT(c), "
                + "COUNT(CASE WHEN c.status IN ('PENDING', 'INVESTIGATING') THEN 1 END), "
                + "COUNT(CASE WHEN c.appealStatus = 'PENDING' THEN 1 END) "
                + "FROM Complaint c WHERE c.complainedUser.id = :id", userId);
        long[] complaintsMade = counts("SELECT COUNT(c) FROM Complaint c WHERE c.complainer.id = :id", userId);
        long[] support = counts("SELECT COUNT(r), COUNT(CASE WHEN r.status <> 'RESOLVED' THEN 1 END) "
                + "FROM SupportRequest r WHERE r.user.id = :id", userId);
        return new AdminUserDetailDto(
                toDto(u),
                u.getPhoneNumber(),
                u.getAccountCreationDate(),
                u.getLastLoginDate(),
                u.getLastPenalizedAt(),
                listings[0],
                listings[1],
                orders[0],
                sales[0],
                complaintsAbout[0],
                complaintsAbout[1],
                complaintsMade[0],
                complaintsAbout[2],
                support[0],
                support[1],
                auditTrailService.forUser(userId),
                adminSanctionService.history(userId)
        );
    }

    /** One row of counts about one user. */
    private long[] counts(String jpql, Long userId) {
        Tuple tuple = entityManager.createQuery(jpql, Tuple.class).setParameter("id", userId).getSingleResult();
        long[] result = new long[tuple.getElements().size()];
        for (int i = 0; i < result.length; i++) {
            result[i] = tuple.get(i, Number.class).longValue();
        }
        return result;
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
