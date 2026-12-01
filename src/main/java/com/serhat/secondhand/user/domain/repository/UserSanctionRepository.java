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
    List<UserSanction> findAllWithUser(@Param("ids") java.util.Collection<UUID> ids);

    long countByStatus(SanctionStatus status);

    long countByStatusAndAccountBlockTrue(SanctionStatus status);

    @Query("SELECT COUNT(s) FROM UserSanction s WHERE s.status = :status AND s.endsAt IS NOT NULL "
            + "AND s.endsAt > :now AND s.endsAt <= :until")
    long countEndingBetween(@Param("status") SanctionStatus status, @Param("now") LocalDateTime now,
                            @Param("until") LocalDateTime until);

    @Query("SELECT COUNT(s) FROM UserSanction s WHERE s.status <> :pending AND s.status <> :rejected "
            + "AND s.startsAt >= :since")
    long countStartedSince(@Param("pending") SanctionStatus pending, @Param("rejected") SanctionStatus rejected,
                           @Param("since") LocalDateTime since);

    long countByLiftedAtGreaterThanEqual(LocalDateTime since);

    long countByPolicyFollowedFalseAndCreatedAtGreaterThanEqual(LocalDateTime since);
}
