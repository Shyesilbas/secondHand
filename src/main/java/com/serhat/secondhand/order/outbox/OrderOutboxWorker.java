package com.serhat.secondhand.order.outbox;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.serhat.secondhand.core.outbox.OutboxProperties;
import com.serhat.secondhand.order.application.OrderKafkaProducer;
import com.serhat.secondhand.order.contract.OrderCancelledKafkaEvent;
import com.serhat.secondhand.order.contract.OrderRefundedKafkaEvent;
import com.serhat.secondhand.payment.outbox.OutboxStatus;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/**
 * Publishes {@code order_outbox_events} to Kafka. Each event runs in its own transaction, so a slow broker holds
 * one row lock and a failure never undoes the events already sent.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class OrderOutboxWorker {

    private final OrderOutboxRepository orderOutboxRepository;
    private final OrderKafkaProducer orderKafkaProducer;
    private final ObjectMapper objectMapper;
    private final OutboxProperties outboxProperties;

    @Lazy
    @Autowired
    private OrderOutboxWorker self;

    @Scheduled(fixedDelayString = "${app.outbox.poll-delay}", initialDelayString = "${app.outbox.poll-delay}")
    public void processOutboxEvents() {
        List<OrderOutboxEvent> events = orderOutboxRepository
                .findByStatusInAndNextAttemptAtLessThanEqualOrderByCreatedAtAsc(
                        List.of(OutboxStatus.PENDING),
                        LocalDateTime.now(),
                        PageRequest.of(0, outboxProperties.batchSize())
                );

        for (OrderOutboxEvent event : events) {
            if (Thread.currentThread().isInterrupted()) {
                break;
            }
            self.processEvent(event.getId());
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void processEvent(UUID eventId) {
        OrderOutboxEvent event = orderOutboxRepository.findByIdForUpdate(eventId).orElse(null);
        if (event == null || event.getStatus() != OutboxStatus.PENDING) {
            return;
        }

        try {
            publish(event).get(outboxProperties.publishTimeout().toMillis(), TimeUnit.MILLISECONDS);

            event.setStatus(OutboxStatus.PROCESSED);
            event.setProcessedAt(LocalDateTime.now());
            event.setLastError(null);
            orderOutboxRepository.save(event);
            log.info("Successfully dispatched order outbox event: id={}, type={}", event.getId(), event.getEventType());
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            recordFailure(event, ex);
        } catch (JsonProcessingException | ExecutionException | TimeoutException | RuntimeException ex) {
            recordFailure(event, ex);
        }
    }

    /** An event type without a topic fails (and ends up FAILED) instead of being marked as sent. */
    private CompletableFuture<Void> publish(OrderOutboxEvent event) throws JsonProcessingException {
        return switch (event.getEventType()) {
            case OrderOutboxService.ORDER_CANCELLED -> orderKafkaProducer.publishOrderCancelled(
                    objectMapper.readValue(event.getPayload(), OrderCancelledKafkaEvent.class));
            case OrderOutboxService.ORDER_REFUNDED -> orderKafkaProducer.publishOrderRefunded(
                    objectMapper.readValue(event.getPayload(), OrderRefundedKafkaEvent.class));
            default -> throw new IllegalStateException("Unknown order outbox event type: " + event.getEventType());
        };
    }

    private void recordFailure(OrderOutboxEvent event, Exception ex) {
        log.error("Failed to dispatch order outbox event: id={}", event.getId(), ex);
        event.setAttemptCount(event.getAttemptCount() + 1);
        event.setLastError(ex.getMessage());

        if (event.getAttemptCount() >= event.getMaxAttempts()) {
            event.setStatus(OutboxStatus.FAILED);
        } else {
            long backoffSeconds = (long) Math.pow(2, event.getAttemptCount());
            event.setNextAttemptAt(LocalDateTime.now().plusSeconds(backoffSeconds));
        }
        orderOutboxRepository.save(event);
    }
}
