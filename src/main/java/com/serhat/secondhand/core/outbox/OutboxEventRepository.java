package com.serhat.secondhand.core.outbox;

import jakarta.persistence.LockModeType;
import jakarta.persistence.QueryHint;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.QueryHints;
import org.springframework.data.repository.NoRepositoryBean;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@NoRepositoryBean
public interface OutboxEventRepository<E extends OutboxEvent> extends JpaRepository<E, UUID> {

    List<E> findByStatusInAndNextAttemptAtLessThanEqualOrderByCreatedAtAsc(
            Collection<OutboxStatus> statuses, LocalDateTime now, Pageable pageable);

    // SKIP LOCKED (-2): another instance already claimed this row
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "-2"))
    @Query("SELECT e FROM #{#entityName} e WHERE e.id = :id")
    Optional<E> findByIdForUpdate(@Param("id") UUID id);

    @Modifying
    @Query("DELETE FROM #{#entityName} e WHERE e.status = :status AND e.processedAt < :cutoff")
    int deleteByStatusAndProcessedAtBefore(@Param("status") OutboxStatus status, @Param("cutoff") LocalDateTime cutoff);

    long countByStatus(OutboxStatus status);

    Page<E> findByStatusOrderByCreatedAtDesc(OutboxStatus status, Pageable pageable);

    Page<E> findAllByOrderByCreatedAtDesc(Pageable pageable);

    Page<E> findByAggregateIdOrderByCreatedAtDesc(String aggregateId, Pageable pageable);

    Page<E> findByStatusAndAggregateIdOrderByCreatedAtDesc(OutboxStatus status, String aggregateId, Pageable pageable);

    /** Atomically moves one event from {@code from} back to {@code to} for a fresh retry cycle; returns the updated row count (0 or 1). */
    @Modifying(clearAutomatically = true)
    @Query("UPDATE #{#entityName} e SET e.status = :to, e.attemptCount = 0, e.nextAttemptAt = :now, e.lastError = null WHERE e.id = :id AND e.status = :from")
    int requeueByIdAndStatus(@Param("id") UUID id, @Param("from") OutboxStatus from, @Param("to") OutboxStatus to,
                             @Param("now") LocalDateTime now);
}
