package com.serhat.secondhand.payment.outbox;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public interface PaymentOutboxRepository extends JpaRepository<PaymentOutboxEvent, UUID> {
    List<PaymentOutboxEvent> findByStatusInAndNextAttemptAtLessThanEqualOrderByCreatedAtAsc(
            List<OutboxStatus> statuses,
            LocalDateTime now,
            Pageable pageable
    );

    // SKIP LOCKED (-2): another instance already claimed this row
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.QueryHints(@jakarta.persistence.QueryHint(name = "jakarta.persistence.lock.timeout", value = "-2"))
    @org.springframework.data.jpa.repository.Query("SELECT e FROM PaymentOutboxEvent e WHERE e.id = :id")
    java.util.Optional<PaymentOutboxEvent> findByIdForUpdate(@org.springframework.data.repository.query.Param("id") UUID id);

    @Modifying
    @Query("DELETE FROM PaymentOutboxEvent e WHERE e.status = :status AND e.processedAt < :cutoff")
    int deleteByStatusAndProcessedAtBefore(@Param("status") OutboxStatus status, @Param("cutoff") LocalDateTime cutoff);

    long countByStatus(OutboxStatus status);

    org.springframework.data.domain.Page<PaymentOutboxEvent> findByStatusOrderByCreatedAtDesc(OutboxStatus status, Pageable pageable);

    org.springframework.data.domain.Page<PaymentOutboxEvent> findAllByOrderByCreatedAtDesc(Pageable pageable);

    org.springframework.data.domain.Page<PaymentOutboxEvent> findByAggregateIdOrderByCreatedAtDesc(String aggregateId, Pageable pageable);

    org.springframework.data.domain.Page<PaymentOutboxEvent> findByStatusAndAggregateIdOrderByCreatedAtDesc(OutboxStatus status, String aggregateId, Pageable pageable);

    /** Atomically moves one event from {@code from} back to {@code to} for a fresh retry cycle; returns the updated row count (0 or 1). */
    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true)
    @org.springframework.data.jpa.repository.Query("UPDATE PaymentOutboxEvent e SET e.status = :to, e.attemptCount = 0, e.nextAttemptAt = :now, e.lastError = null, e.updatedAt = :now WHERE e.id = :id AND e.status = :from")
    int requeueByIdAndStatus(@org.springframework.data.repository.query.Param("id") UUID id,
                             @org.springframework.data.repository.query.Param("from") OutboxStatus from,
                             @org.springframework.data.repository.query.Param("to") OutboxStatus to,
                             @org.springframework.data.repository.query.Param("now") LocalDateTime now);
}
