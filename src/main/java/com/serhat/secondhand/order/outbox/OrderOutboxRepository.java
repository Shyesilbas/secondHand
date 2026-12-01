package com.serhat.secondhand.order.outbox;

import com.serhat.secondhand.payment.outbox.OutboxStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.Modifying;

public interface OrderOutboxRepository extends JpaRepository<OrderOutboxEvent, UUID> {

    // SKIP LOCKED (-2): rows claimed by another instance are skipped
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.QueryHints(@jakarta.persistence.QueryHint(name = "jakarta.persistence.lock.timeout", value = "-2"))
    @Query("SELECT e FROM OrderOutboxEvent e " +
           "WHERE e.status IN :statuses AND e.nextAttemptAt <= :now " +
           "ORDER BY e.createdAt ASC")
    List<OrderOutboxEvent> findPendingEvents(
            @Param("statuses") Collection<OutboxStatus> statuses,
            @Param("now") LocalDateTime now,
            Pageable pageable
    );

    @Modifying
    @Query("DELETE FROM OrderOutboxEvent e WHERE e.status = :status AND e.processedAt < :cutoff")
    int deleteByStatusAndProcessedAtBefore(@Param("status") OutboxStatus status, @Param("cutoff") LocalDateTime cutoff);

    long countByStatus(OutboxStatus status);

    org.springframework.data.domain.Page<OrderOutboxEvent> findByStatusOrderByCreatedAtDesc(OutboxStatus status, Pageable pageable);

    org.springframework.data.domain.Page<OrderOutboxEvent> findAllByOrderByCreatedAtDesc(Pageable pageable);

    org.springframework.data.domain.Page<OrderOutboxEvent> findByAggregateIdOrderByCreatedAtDesc(String aggregateId, Pageable pageable);

    org.springframework.data.domain.Page<OrderOutboxEvent> findByStatusAndAggregateIdOrderByCreatedAtDesc(OutboxStatus status, String aggregateId, Pageable pageable);

    /** Atomically moves one event from {@code from} back to {@code to} for a fresh retry cycle; returns the updated row count (0 or 1). */
    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true)
    @org.springframework.data.jpa.repository.Query("UPDATE OrderOutboxEvent e SET e.status = :to, e.attemptCount = 0, e.nextAttemptAt = :now, e.lastError = null WHERE e.id = :id AND e.status = :from")
    int requeueByIdAndStatus(@org.springframework.data.repository.query.Param("id") UUID id,
                             @org.springframework.data.repository.query.Param("from") OutboxStatus from,
                             @org.springframework.data.repository.query.Param("to") OutboxStatus to,
                             @org.springframework.data.repository.query.Param("now") LocalDateTime now);
}
