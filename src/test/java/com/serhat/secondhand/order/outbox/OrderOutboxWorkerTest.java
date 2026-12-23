package com.serhat.secondhand.order.outbox;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.serhat.secondhand.core.outbox.OutboxProperties;
import com.serhat.secondhand.order.application.OrderKafkaProducer;
import com.serhat.secondhand.payment.outbox.OutboxStatus;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class OrderOutboxWorkerTest {

    private final OrderOutboxRepository repository = mock(OrderOutboxRepository.class);
    private final OrderKafkaProducer producer = mock(OrderKafkaProducer.class);
    private final OrderOutboxWorker worker = new OrderOutboxWorker(repository, producer, new ObjectMapper(),
            new OutboxProperties(7, Duration.ofMillis(50), new OutboxProperties.Cleanup(3)));

    private OrderOutboxEvent pending(String type) {
        UUID id = UUID.randomUUID();
        OrderOutboxEvent event = OrderOutboxEvent.builder().id(id).eventType(type).status(OutboxStatus.PENDING)
                .payload("{\"orderId\":1,\"orderNumber\":\"ORD-1\"}").build();
        when(repository.findByIdForUpdate(id)).thenReturn(Optional.of(event));
        return event;
    }

    @Test
    void ackedEventIsProcessed() {
        OrderOutboxEvent event = pending("ORDER_CANCELLED");
        when(producer.publishOrderCancelled(any())).thenReturn(CompletableFuture.completedFuture(null));

        worker.processEvent(event.getId());

        assertThat(event.getStatus()).isEqualTo(OutboxStatus.PROCESSED);
        assertThat(event.getProcessedAt()).isNotNull();
    }

    @Test
    void refundGoesToTheRefundTopic() {
        OrderOutboxEvent event = pending("ORDER_REFUNDED");
        when(producer.publishOrderRefunded(any())).thenReturn(CompletableFuture.completedFuture(null));

        worker.processEvent(event.getId());

        assertThat(event.getStatus()).isEqualTo(OutboxStatus.PROCESSED);
        verify(producer).publishOrderRefunded(any());
    }

    @Test
    void missingAckIsRetriedLater() {
        OrderOutboxEvent event = pending("ORDER_CANCELLED");
        when(producer.publishOrderCancelled(any())).thenReturn(new CompletableFuture<>());

        worker.processEvent(event.getId());

        assertThat(event.getStatus()).isEqualTo(OutboxStatus.PENDING);
        assertThat(event.getAttemptCount()).isEqualTo(1);
        assertThat(event.getNextAttemptAt()).isNotNull();
    }

    @Test
    void unknownEventTypeIsNeverMarkedAsSent() {
        OrderOutboxEvent event = pending("ORDER_SHIPPED");
        event.setMaxAttempts(1);

        worker.processEvent(event.getId());

        assertThat(event.getStatus()).isEqualTo(OutboxStatus.FAILED);
        assertThat(event.getLastError()).contains("ORDER_SHIPPED");
        verifyNoInteractions(producer);
    }

    @Test
    void eventHandledByAnotherInstanceIsNotSentAgain() {
        OrderOutboxEvent event = pending("ORDER_CANCELLED");
        event.setStatus(OutboxStatus.PROCESSED);

        worker.processEvent(event.getId());

        verifyNoInteractions(producer);
    }

    @Test
    void pollHandsEachEventToItsOwnTransaction() {
        OrderOutboxWorker self = mock(OrderOutboxWorker.class);
        ReflectionTestUtils.setField(worker, "self", self);
        OrderOutboxEvent first = OrderOutboxEvent.builder().id(UUID.randomUUID()).build();
        OrderOutboxEvent second = OrderOutboxEvent.builder().id(UUID.randomUUID()).build();
        when(repository.findByStatusInAndNextAttemptAtLessThanEqualOrderByCreatedAtAsc(
                eq(List.of(OutboxStatus.PENDING)), any(), eq(PageRequest.of(0, 7)))).thenReturn(List.of(first, second));

        worker.processOutboxEvents();

        verify(self).processEvent(first.getId());
        verify(self).processEvent(second.getId());
    }
}
