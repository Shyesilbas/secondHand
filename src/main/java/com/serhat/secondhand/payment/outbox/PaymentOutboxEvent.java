package com.serhat.secondhand.payment.outbox;

import com.serhat.secondhand.core.outbox.OutboxEvent;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

import java.time.LocalDateTime;

@Entity
@Table(name = "payment_outbox_events",
    indexes = {
        @Index(name = "idx_payment_outbox_aggregate", columnList = "aggregate_type, aggregate_id"),
        @Index(name = "idx_payment_outbox_status_next_attempt", columnList = "status, next_attempt_at")
    })
@Getter
@Setter
@NoArgsConstructor
@SuperBuilder
public class PaymentOutboxEvent extends OutboxEvent {

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    @PreUpdate
    void touch() {
        updatedAt = LocalDateTime.now();
    }
}
