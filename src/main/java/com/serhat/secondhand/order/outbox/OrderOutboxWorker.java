package com.serhat.secondhand.order.outbox;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.serhat.secondhand.core.outbox.OutboxProperties;
import com.serhat.secondhand.core.outbox.OutboxWorker;
import com.serhat.secondhand.order.application.OrderKafkaProducer;
import com.serhat.secondhand.order.contract.OrderCancelledKafkaEvent;
import com.serhat.secondhand.order.contract.OrderRefundedKafkaEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;

import java.util.concurrent.CompletableFuture;

/** Publishes {@code order_outbox_events} to the cancelled and refunded topics. */
@Component
public class OrderOutboxWorker extends OutboxWorker<OrderOutboxEvent> {

    private final OrderKafkaProducer orderKafkaProducer;
    private final ObjectMapper objectMapper;

    public OrderOutboxWorker(OrderOutboxRepository orderOutboxRepository, OrderKafkaProducer orderKafkaProducer,
                             ObjectMapper objectMapper,
                             OutboxProperties outboxProperties,
                             PlatformTransactionManager transactionManager) {
        super(orderOutboxRepository, outboxProperties, transactionManager);
        this.orderKafkaProducer = orderKafkaProducer;
        this.objectMapper = objectMapper;
    }

    @Override
    protected CompletableFuture<?> publish(OrderOutboxEvent event) throws JsonProcessingException {
        return switch (event.getEventType()) {
            case OrderOutboxService.ORDER_CANCELLED -> orderKafkaProducer.publishOrderCancelled(
                    objectMapper.readValue(event.getPayload(), OrderCancelledKafkaEvent.class));
            case OrderOutboxService.ORDER_REFUNDED -> orderKafkaProducer.publishOrderRefunded(
                    objectMapper.readValue(event.getPayload(), OrderRefundedKafkaEvent.class));
            default -> throw new IllegalStateException("Unknown order outbox event type: " + event.getEventType());
        };
    }
}
