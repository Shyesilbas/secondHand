package com.serhat.secondhand.complaint.repository;

import com.serhat.secondhand.complaint.Complaint;
import com.serhat.secondhand.complaint.ComplaintStatus;
import com.serhat.secondhand.user.domain.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import com.serhat.secondhand.complaint.AppealStatus;
import com.serhat.secondhand.complaint.PenaltyAction;
import com.serhat.secondhand.complaint.repository.projection.ListingComplaintCount;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.Modifying;

@Repository
public interface ComplaintRepository extends JpaRepository<Complaint, String> {

    long countByAppealStatus(AppealStatus appealStatus);


    @Query("SELECT c FROM Complaint c " +
           "JOIN FETCH c.complainer " +
           "JOIN FETCH c.complainedUser " +
           "WHERE c.complainer.id = :userId")
    List<Complaint> findByComplainerIdWithDetails(@Param("userId") Long userId);

    @Query("SELECT c FROM Complaint c " +
           "JOIN FETCH c.complainer " +
           "JOIN FETCH c.complainedUser " +
           "WHERE c.complainedUser.id = :userId")
    List<Complaint> findByComplainedUserIdWithDetails(@Param("userId") Long userId);

    @Query("SELECT c FROM Complaint c WHERE c.complainedUser.id = :userId ORDER BY c.createdAt DESC")
    List<Complaint> findHistoryByComplainedUserId(@Param("userId") Long userId, Pageable pageable);

    interface QueuedComplaint {
        String getId();
        LocalDateTime getEligibleForReviewAt();
    }

    /** Served by the partial index {@code idx_complaints_review_queue}. */
    @Query("SELECT c.id AS id, c.eligibleForReviewAt AS eligibleForReviewAt FROM Complaint c " +
           "WHERE c.status = com.serhat.secondhand.complaint.ComplaintStatus.PENDING " +
           "ORDER BY c.eligibleForReviewAt ASC, c.id ASC")
    Slice<QueuedComplaint> findPendingForQueue(Pageable pageable);

    @Query("SELECT c.appealStatus FROM Complaint c WHERE c.id = :id")
    Optional<AppealStatus> findAppealStatusById(@Param("id") String id);

    @Query("SELECT c.id AS id, c.appealSubmittedAt AS eligibleForReviewAt FROM Complaint c " +
           "WHERE c.appealStatus = com.serhat.secondhand.complaint.AppealStatus.PENDING " +
           "ORDER BY c.appealSubmittedAt ASC, c.id ASC")
    Slice<QueuedComplaint> findPendingAppealsForQueue(Pageable pageable);

    @Query("SELECT c.status FROM Complaint c WHERE c.id = :id")
    Optional<ComplaintStatus> findStatusById(@Param("id") String id);

    boolean existsByComplainerAndComplainedUserAndStatusIn(User complainer, User complainedUser,
                                                            Collection<ComplaintStatus> statuses);

    @Query("SELECT c FROM Complaint c " +
           "JOIN FETCH c.complainer " +
           "JOIN FETCH c.complainedUser " +
           "LEFT JOIN FETCH c.listing " +
           "WHERE c.id = :id")
    Optional<Complaint> findByIdWithDetails(@Param("id") String id);

    /** Atomically claims a queued complaint for review; 0 means someone else has it or it is closed. */
    @Modifying
    @Query("UPDATE Complaint c SET c.status = com.serhat.secondhand.complaint.ComplaintStatus.INVESTIGATING, " +
           "c.updatedAt = :now WHERE c.id = :id AND c.status = com.serhat.secondhand.complaint.ComplaintStatus.PENDING")
    int claimForReview(@Param("id") String id, @Param("now") LocalDateTime now);

    @Modifying
    @Query("UPDATE Complaint c SET c.status = com.serhat.secondhand.complaint.ComplaintStatus.PENDING, " +
           "c.updatedAt = :now WHERE c.id = :id AND c.status = com.serhat.secondhand.complaint.ComplaintStatus.INVESTIGATING")
    int releaseClaim(@Param("id") String id, @Param("now") LocalDateTime now);

    /** Reviews that never finished (crash between claim and decision) go back to the queue. */
    @Modifying
    @Query("UPDATE Complaint c SET c.status = com.serhat.secondhand.complaint.ComplaintStatus.PENDING " +
           "WHERE c.status = com.serhat.secondhand.complaint.ComplaintStatus.INVESTIGATING AND c.updatedAt < :before")
    int releaseStaleClaims(@Param("before") LocalDateTime before);

    @Query("SELECT COUNT(c) FROM Complaint c WHERE c.complainedUser.id = :userId " +
           "AND c.status = com.serhat.secondhand.complaint.ComplaintStatus.RESOLVED " +
           "AND c.appealStatus <> com.serhat.secondhand.complaint.AppealStatus.APPROVED")
    long countUpheldAgainst(@Param("userId") Long userId);

    @Query("SELECT COUNT(c) FROM Complaint c WHERE c.complainedUser.id = :userId " +
           "AND c.status = com.serhat.secondhand.complaint.ComplaintStatus.RESOLVED " +
           "AND c.appealStatus <> com.serhat.secondhand.complaint.AppealStatus.APPROVED " +
           "AND c.penaltyAction = :action")
    long countPenaltiesAgainst(@Param("userId") Long userId,
                               @Param("action") PenaltyAction action);

    @Query("SELECT COUNT(c) FROM Complaint c WHERE c.complainer.id = :userId AND c.badFaithReport = true " +
           "AND c.appealStatus <> com.serhat.secondhand.complaint.AppealStatus.APPROVED")
    long countBadFaithReportsBy(@Param("userId") Long userId);

    /** Other complaints against {@code userId} since {@code since}, newest first (brigade signals). */
    @Query("SELECT c.id AS id, c.complainer.id AS complainerId, " +
           "c.complainer.accountCreationDate AS complainerCreated, c.complainer.lastLoginIp AS complainerIp, " +
           "c.reason AS reason, c.description AS description " +
           "FROM Complaint c WHERE c.complainedUser.id = :userId AND c.createdAt >= :since AND c.id <> :excludeId " +
           "ORDER BY c.createdAt DESC")
    List<RelatedComplaint> findRecentAgainst(@Param("userId") Long userId,
                                             @Param("since") LocalDateTime since,
                                             @Param("excludeId") String excludeId,
                                             Pageable pageable);

    interface RelatedComplaint {
        String getId();
        Long getComplainerId();
        LocalDate getComplainerCreated();
        String getComplainerIp();
        String getReason();
        String getDescription();
    }

    /** Records an appeal only if none was filed yet; returns 0 when another request got there first. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE Complaint c SET c.appealStatus = com.serhat.secondhand.complaint.AppealStatus.PENDING, " +
           "c.appealReason = :reason, c.appealSubmittedAt = :now, c.updatedAt = :now " +
           "WHERE c.id = :id AND c.appealStatus = com.serhat.secondhand.complaint.AppealStatus.NONE")
    int markAppealPending(@Param("id") String id, @Param("reason") String reason,
                          @Param("now") LocalDateTime now);

    /** Batch load with both parties, for admin task reference summaries. */
    @Query("SELECT c FROM Complaint c LEFT JOIN FETCH c.complainer LEFT JOIN FETCH c.complainedUser WHERE c.id IN :ids")
    List<Complaint> findAllWithParties(@Param("ids") Collection<String> ids);

    /** Listing complaint counts for the admin listing table. */
    @Query("SELECT new com.serhat.secondhand.complaint.repository.projection.ListingComplaintCount(c.listing.id, COUNT(c)) " +
           "FROM Complaint c WHERE c.listing.id IN :ids GROUP BY c.listing.id")
    List<ListingComplaintCount> countByListingIds(@Param("ids") Collection<UUID> ids);
}
