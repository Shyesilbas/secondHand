package com.serhat.secondhand.payment.outbox;

import com.serhat.secondhand.core.outbox.OutboxEventRepository;
import com.serhat.secondhand.core.outbox.OutboxStatus;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.UUID;

public interface PaymentOutboxRepository extends OutboxEventRepository<PaymentOutboxEvent> {

    /** Also moves {@code updatedAt}, which only this table has. */
    @Override
    @Modifying(clearAutomatically = true)
    @Query("UPDATE PaymentOutboxEvent e SET e.status = :to, e.attemptCount = 0, e.nextAttemptAt = :now, e.lastError = null, e.updatedAt = :now WHERE e.id = :id AND e.status = :from")
    int requeueByIdAndStatus(@Param("id") UUID id, @Param("from") OutboxStatus from, @Param("to") OutboxStatus to,
                             @Param("now") LocalDateTime now);
}
