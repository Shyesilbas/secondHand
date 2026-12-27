package com.serhat.secondhand.escrow.outbox;

import com.serhat.secondhand.core.outbox.OutboxEvent;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.NoArgsConstructor;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "escrow_outbox_events",
    indexes = {
        @Index(name = "idx_escrow_outbox_aggregate", columnList = "aggregate_type, aggregate_id"),
        @Index(name = "idx_escrow_outbox_status_next_attempt", columnList = "status, next_attempt_at")
    })
@NoArgsConstructor
@SuperBuilder
public class EscrowOutboxEvent extends OutboxEvent {
}
