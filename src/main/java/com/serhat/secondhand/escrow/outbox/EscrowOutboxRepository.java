package com.serhat.secondhand.escrow.outbox;

import com.serhat.secondhand.core.outbox.OutboxEventRepository;

public interface EscrowOutboxRepository extends OutboxEventRepository<EscrowOutboxEvent> {
}
