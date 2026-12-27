package com.serhat.secondhand.order.outbox;

import com.serhat.secondhand.core.outbox.OutboxEventRepository;

public interface OrderOutboxRepository extends OutboxEventRepository<OrderOutboxEvent> {
}
