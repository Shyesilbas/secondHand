package com.serhat.secondhand.core.outbox;

import com.serhat.secondhand.escrow.outbox.EscrowOutboxEvent;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionOperations;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class OutboxWorkerTest {

    @SuppressWarnings("unchecked")
    private final OutboxEventRepository<EscrowOutboxEvent> repository = mock(OutboxEventRepository.class);
    private CompletableFuture<?> broker = CompletableFuture.completedFuture(null);
    private int published;

    private final OutboxWorker<EscrowOutboxEvent> worker =
            new OutboxWorker<>(repository, properties(), TransactionOperations.withoutTransaction()) {
                @Override
                protected CompletableFuture<?> publish(EscrowOutboxEvent event) {
                    published++;
                    return broker;
                }
            };

    private static OutboxProperties properties() {
        OutboxProperties properties = mock(OutboxProperties.class);
        when(properties.publishTimeout()).thenReturn(Duration.ofMillis(50));
        return properties;
    }

    private EscrowOutboxEvent stored(OutboxStatus status, int attempts) {
        EscrowOutboxEvent event = EscrowOutboxEvent.builder().id(UUID.randomUUID()).status(status).attemptCount(attempts).build();
        when(repository.findByIdForUpdate(event.getId())).thenReturn(Optional.of(event));
        return event;
    }

    @Test
    void aSentEventIsMarkedProcessed() {
        EscrowOutboxEvent event = stored(OutboxStatus.PENDING, 2);

        worker.processEvent(event.getId());

        assertThat(event.getStatus()).isEqualTo(OutboxStatus.PROCESSED);
        assertThat(event.getProcessedAt()).isNotNull();
        assertThat(event.getAttemptCount()).isEqualTo(2);
    }

    @Test
    void anEventAnotherInstanceFinishedIsNotSentAgain() {
        for (OutboxStatus status : new OutboxStatus[]{OutboxStatus.PROCESSED, OutboxStatus.FAILED}) {
            worker.processEvent(stored(status, 0).getId());
        }
        worker.processEvent(UUID.randomUUID());

        assertThat(published).isZero();
        verify(repository, never()).save(any());
    }

    @Test
    void aSilentBrokerIsRetriedLater() {
        broker = new CompletableFuture<>();
        EscrowOutboxEvent event = stored(OutboxStatus.PENDING, 0);

        worker.processEvent(event.getId());

        assertThat(event.getStatus()).isEqualTo(OutboxStatus.PENDING);
        assertThat(event.getAttemptCount()).isEqualTo(1);
        assertThat(event.getNextAttemptAt()).isAfter(LocalDateTime.now().plusSeconds(5));
    }

    @Test
    void theLastAttemptEndsAsFailed() {
        broker = CompletableFuture.failedFuture(new IllegalStateException("down"));
        EscrowOutboxEvent event = stored(OutboxStatus.PENDING, 9);

        worker.processEvent(event.getId());

        assertThat(event.getStatus()).isEqualTo(OutboxStatus.FAILED);
        assertThat(event.getLastError()).contains("down");
    }

    @Test
    void waitDoublesUpToFiveMinutes() {
        assertThat(OutboxWorker.backoffSeconds(1)).isEqualTo(10);
        assertThat(OutboxWorker.backoffSeconds(5)).isEqualTo(160);
        assertThat(OutboxWorker.backoffSeconds(6)).isEqualTo(300);
        assertThat(OutboxWorker.backoffSeconds(60)).isEqualTo(300);
    }
}
