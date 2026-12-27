package com.serhat.secondhand.core.outbox;

import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/**
 * Sends the pending events of one outbox table to Kafka and records the outcome. Each event runs in its own
 * transaction, so a slow broker holds one row lock and a failure never undoes the events already sent.
 * A subclass only says how one event is published.
 */
@Slf4j
public abstract class OutboxWorker<E extends OutboxEvent> {

    private static final long MAX_BACKOFF_SECONDS = 300;

    private final OutboxEventRepository<E> repository;
    private final OutboxProperties outboxProperties;
    private final TransactionOperations requiresNewTx;

    protected OutboxWorker(OutboxEventRepository<E> repository,
                           OutboxProperties outboxProperties,
                           PlatformTransactionManager transactionManager) {
        this(repository, outboxProperties, requiresNewTemplate(transactionManager));
    }

    OutboxWorker(OutboxEventRepository<E> repository,
                 OutboxProperties outboxProperties,
                 TransactionOperations requiresNewTx) {
        this.repository = repository;
        this.outboxProperties = outboxProperties;
        this.requiresNewTx = requiresNewTx;
    }

    private static TransactionTemplate requiresNewTemplate(PlatformTransactionManager transactionManager) {
        TransactionTemplate template = new TransactionTemplate(transactionManager);
        template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        return template;
    }

    /**
     * Hands one event to Kafka; the future completes with the broker's ack. An event that cannot be read or has
     * no topic must throw: it is retried and ends up {@code FAILED}, never marked as sent.
     */
    protected abstract CompletableFuture<?> publish(E event) throws Exception;

    @Scheduled(fixedDelayString = "${app.outbox.poll-delay}", initialDelayString = "${app.outbox.poll-delay}")
    public void processPendingEvents() {
        List<E> events = repository.findByStatusInAndNextAttemptAtLessThanEqualOrderByCreatedAtAsc(
                List.of(OutboxStatus.PENDING), LocalDateTime.now(), PageRequest.of(0, outboxProperties.batchSize()));

        for (E event : events) {
            if (Thread.currentThread().isInterrupted()) {
                break;
            }
            processEvent(event.getId());
        }
    }

    public void processEvent(UUID eventId) {
        requiresNewTx.executeWithoutResult(status -> processEventInTransaction(eventId));
    }

    private void processEventInTransaction(UUID eventId) {
        E event = repository.findByIdForUpdate(eventId).orElse(null);
        if (event == null || event.getStatus() != OutboxStatus.PENDING) {
            return;
        }
        try {
            publish(event).get(outboxProperties.publishTimeout().toMillis(), TimeUnit.MILLISECONDS);
            event.setStatus(OutboxStatus.PROCESSED);
            event.setProcessedAt(LocalDateTime.now());
            event.setLastError(null);
            repository.save(event);
            log.info("Outbox event sent: id={}, type={}", eventId, event.getEventType());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            recordFailure(event, e);
        } catch (Exception e) {
            recordFailure(event, e);
        }
    }

    private void recordFailure(E event, Exception cause) {
        int attempts = event.getAttemptCount() + 1;
        event.setAttemptCount(attempts);
        event.setLastError(cause.getMessage());
        if (attempts >= event.getMaxAttempts()) {
            event.setStatus(OutboxStatus.FAILED);
        } else {
            event.setNextAttemptAt(LocalDateTime.now().plusSeconds(backoffSeconds(attempts)));
        }
        repository.save(event);
        log.error("Outbox event not sent: id={}, type={}, attempt={}/{}", event.getId(), event.getEventType(),
                attempts, event.getMaxAttempts(), cause);
    }

    /** 10, 20, 40, 80, 160 seconds, then every 5 minutes. */
    static long backoffSeconds(int attempts) {
        return (long) Math.min(MAX_BACKOFF_SECONDS, 5 * Math.pow(2, attempts));
    }
}
