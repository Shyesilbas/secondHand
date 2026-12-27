package com.serhat.secondhand.user.domain.repository;

import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.Collection;

public interface UserSanctionRepository extends JpaRepository<UserSanction, UUID> {

    List<UserSanction> findByUser_IdAndStatus(Long userId, SanctionStatus status);

    List<UserSanction> findByUser_IdOrderByCreatedAtDesc(Long userId);

    List<UserSanction> findByComplaintIdAndStatus(String complaintId, SanctionStatus status);

    List<UserSanction> findByComplaintIdOrderByCreatedAtDesc(String complaintId);

    List<UserSanction> findBySupportRequestIdOrderByCreatedAtDesc(Long supportRequestId);

    @Query("SELECT s FROM UserSanction s JOIN FETCH s.user WHERE s.status = :status "
            + "AND s.endsAt IS NOT NULL AND s.endsAt <= :now ORDER BY s.endsAt")
    List<UserSanction> findDue(@Param("status") SanctionStatus status, @Param("now") LocalDateTime now, Pageable pageable);

    @Query(value = "SELECT nextval('user_sanction_no_seq')", nativeQuery = true)
    long nextSanctionNoSequence();

    @Query("SELECT s FROM UserSanction s JOIN FETCH s.user WHERE s.id IN :ids")
    List<UserSanction> findAllWithUser(@Param("ids") Collection<UUID> ids);

    long countByStatus(SanctionStatus status);

    /** The counters of the sanctions overview, read with one pass over the table. */
    @Query("""
            SELECT COUNT(CASE WHEN s.status = 'ACTIVE' THEN 1 END) AS activeTotal,
                   COUNT(CASE WHEN s.status = 'ACTIVE' AND s.accountBlock = true THEN 1 END) AS activeAccountBlocks,
                   COUNT(CASE WHEN s.status = 'PENDING_APPROVAL' THEN 1 END) AS pendingApproval,
                   COUNT(CASE WHEN s.status = 'ACTIVE' AND s.endsAt > :now AND s.endsAt <= :endingUntil THEN 1 END) AS endingSoon,
                   COUNT(CASE WHEN s.status NOT IN ('PENDING_APPROVAL', 'REJECTED') AND s.startsAt >= :recentSince THEN 1 END) AS recentlyApplied,
                   COUNT(CASE WHEN s.liftedAt >= :recentSince THEN 1 END) AS recentlyLifted,
                   COUNT(CASE WHEN s.policyFollowed = false AND s.createdAt >= :deviationsSince THEN 1 END) AS policyDeviations
            FROM UserSanction s
            """)
    SanctionCounts countForOverview(@Param("now") LocalDateTime now, @Param("endingUntil") LocalDateTime endingUntil,
                                    @Param("recentSince") LocalDateTime recentSince,
                                    @Param("deviationsSince") LocalDateTime deviationsSince);

    interface SanctionCounts {
        long getActiveTotal();
        long getActiveAccountBlocks();
        long getPendingApproval();
        long getEndingSoon();
        long getRecentlyApplied();
        long getRecentlyLifted();
        long getPolicyDeviations();
    }
}
