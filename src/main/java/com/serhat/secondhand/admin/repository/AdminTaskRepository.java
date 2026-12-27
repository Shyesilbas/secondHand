package com.serhat.secondhand.admin.repository;

import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.entity.AdminTask;
import com.serhat.secondhand.admin.entity.AdminTaskPriority;
import com.serhat.secondhand.admin.entity.AdminTaskStatus;
import com.serhat.secondhand.admin.repository.projection.AdminActiveLoad;
import com.serhat.secondhand.admin.repository.projection.AdminTaskMetricsProjection;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface AdminTaskRepository extends JpaRepository<AdminTask, Long> {

    @Query("SELECT COUNT(t) FROM AdminTask t WHERE t.referenceType = :referenceType AND t.status IN :statuses "
            + "AND t.dueAt IS NOT NULL AND t.dueAt < :now")
    long countOverdue(@Param("referenceType") String referenceType,
                      @Param("statuses") Collection<AdminTaskStatus> statuses,
                      @Param("now") LocalDateTime now);

    /** Unclosed tasks of a record type whose due time passed and that were not escalated to {@code escalated} yet. */
    @Query("SELECT t FROM AdminTask t LEFT JOIN FETCH t.assignedAdmin WHERE t.referenceType = :referenceType "
            + "AND t.status IN :statuses AND t.dueAt IS NOT NULL AND t.dueAt < :now AND t.priority <> :escalated "
            + "ORDER BY t.dueAt ASC")
    List<AdminTask> findOverdueNotEscalated(@Param("referenceType") String referenceType,
                                            @Param("statuses") Collection<AdminTaskStatus> statuses,
                                            @Param("now") LocalDateTime now,
                                            @Param("escalated") AdminTaskPriority escalated,
                                            Pageable pageable);

    @Query(value = "SELECT nextval('admin_task_no_seq')", nativeQuery = true)
    long nextTaskNoSequence();

    Optional<AdminTask> findFirstByReferenceTypeAndReferenceIdAndStatusIn(
            String referenceType,
            String referenceId,
            List<AdminTaskStatus> statuses
    );

    /** Latest task for a referenced record (any status), used to link complaints and support requests to their task. */
    Optional<AdminTask> findFirstByReferenceTypeAndReferenceIdOrderByCreatedAtDesc(String referenceType, String referenceId);

    @Query("SELECT t FROM AdminTask t LEFT JOIN FETCH t.assignedAdmin "
            + "WHERE t.referenceType = :referenceType AND t.referenceId IN :referenceIds ORDER BY t.createdAt DESC")
    List<AdminTask> findByReference(@Param("referenceType") String referenceType,
                                    @Param("referenceIds") Collection<String> referenceIds);




    @Query("SELECT t FROM AdminTask t WHERE t.assignedAdmin.id = :adminId AND t.status = :status AND t.closedAt >= :since")
    List<AdminTask> findClosedSince(@Param("adminId") Long adminId,
                                    @Param("status") AdminTaskStatus status,
                                    @Param("since") LocalDateTime since);

    /** Unclosed load per admin (OPEN assigned plus IN_PROGRESS), as {@code [adminId, count]} rows. */
    /**
     * Per admin, in one pass: routed OPEN, IN_PROGRESS, CLOSED since {@code monthStart}, CLOSED in total and the
     * average claim-to-close minutes of closed tasks (negative spans count as 0). Replaces loading every closed task.
     */
    @Query(value = "SELECT assigned_admin_id AS adminId, "
            + "COUNT(*) FILTER (WHERE status = 'OPEN') AS assignedOpen, "
            + "COUNT(*) FILTER (WHERE status = 'IN_PROGRESS') AS activeTasks, "
            + "COUNT(*) FILTER (WHERE status = 'CLOSED' AND closed_at >= :monthStart) AS monthlyClosed, "
            + "COUNT(*) FILTER (WHERE status = 'CLOSED') AS totalClosed, "
            + "AVG(GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (closed_at - claimed_at)) / 60))) "
            + "FILTER (WHERE status = 'CLOSED' AND closed_at IS NOT NULL AND claimed_at IS NOT NULL) AS avgMinutes "
            + "FROM admin_tasks WHERE assigned_admin_id IN (:adminIds) GROUP BY assigned_admin_id",
            nativeQuery = true)
    List<AdminTaskMetricsProjection> metricsByAdmin(@Param("adminIds") Collection<Long> adminIds,
                                                    @Param("monthStart") LocalDateTime monthStart);

    @Query("SELECT new com.serhat.secondhand.admin.repository.projection.AdminActiveLoad(t.assignedAdmin.id, COUNT(t)) "
            + "FROM AdminTask t WHERE t.assignedAdmin.id IN :adminIds "
            + "AND t.status IN (com.serhat.secondhand.admin.entity.AdminTaskStatus.OPEN, "
            + "com.serhat.secondhand.admin.entity.AdminTaskStatus.IN_PROGRESS) GROUP BY t.assignedAdmin.id")
    List<AdminActiveLoad> countActiveLoadByAdmin(@Param("adminIds") Collection<Long> adminIds);

    @Query("SELECT t FROM AdminTask t WHERE t.status = com.serhat.secondhand.admin.entity.AdminTaskStatus.OPEN "
            + "AND t.assignedAdmin IS NULL ORDER BY t.createdAt ASC")
    List<AdminTask> findUnassignedOpen(Pageable pageable);

    /** Routes an unassigned OPEN task; 0 means another node or admin got it first. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE AdminTask t SET t.assignedAdmin = :admin, t.assignedAt = :now, t.updatedAt = :now "
            + "WHERE t.id = :taskId AND t.status = com.serhat.secondhand.admin.entity.AdminTaskStatus.OPEN "
            + "AND t.assignedAdmin IS NULL")
    int assignIfUnassigned(@Param("taskId") Long taskId, @Param("admin") AdminAccount admin, @Param("now") LocalDateTime now);

    /** Atomically claims an OPEN task that is unassigned or routed to {@code admin}; 0 means it was not claimable. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE AdminTask t SET t.status = com.serhat.secondhand.admin.entity.AdminTaskStatus.IN_PROGRESS, "
            + "t.assignedAdmin = :admin, t.claimedAt = :now, t.assignedAt = COALESCE(t.assignedAt, :now), t.updatedAt = :now "
            + "WHERE t.id = :taskId AND t.status = com.serhat.secondhand.admin.entity.AdminTaskStatus.OPEN "
            + "AND (t.assignedAdmin IS NULL OR t.assignedAdmin = :admin)")
    int claimIfOpen(@Param("taskId") Long taskId, @Param("admin") AdminAccount admin, @Param("now") LocalDateTime now);

    /** Returns an away admin's routed but unclaimed tasks to the pool. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE AdminTask t SET t.assignedAdmin = NULL, t.assignedAt = NULL, t.updatedAt = :now "
            + "WHERE t.assignedAdmin.id = :adminId AND t.status = com.serhat.secondhand.admin.entity.AdminTaskStatus.OPEN")
    int releaseUnclaimed(@Param("adminId") Long adminId, @Param("now") LocalDateTime now);
}
