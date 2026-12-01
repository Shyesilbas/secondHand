package com.serhat.secondhand.core.outbox;

import com.serhat.secondhand.escrow.outbox.EscrowOutboxEvent;
import com.serhat.secondhand.escrow.outbox.EscrowOutboxRepository;
import com.serhat.secondhand.order.outbox.OrderOutboxRepository;
import com.serhat.secondhand.payment.outbox.OutboxStatus;
import com.serhat.secondhand.payment.outbox.PaymentOutboxEvent;
import com.serhat.secondhand.payment.outbox.PaymentOutboxRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class OutboxAdminServiceListTest {

    private PaymentOutboxRepository paymentRepo;
    private OrderOutboxRepository orderRepo;
    private EscrowOutboxRepository escrowRepo;
    private OutboxAdminService service;

    @BeforeEach
    void setUp() {
        paymentRepo = mock(PaymentOutboxRepository.class);
        orderRepo = mock(OrderOutboxRepository.class);
        escrowRepo = mock(EscrowOutboxRepository.class);
        service = new OutboxAdminService(paymentRepo, orderRepo, escrowRepo);
    }

    @Test
    void listEventsFiltersByTypeAndStatus() {
        UUID id = UUID.randomUUID();
        PaymentOutboxEvent event = PaymentOutboxEvent.builder()
                .id(id)
                .eventType("PAYMENT_COMPLETED")
                .aggregateType("PAYMENT")
                .aggregateId("agg-1")
                .status(OutboxStatus.FAILED)
                .attemptCount(10)
                .maxAttempts(10)
                .lastError("Kafka timeout")
                .createdAt(LocalDateTime.now())
                .build();

        when(paymentRepo.findByStatusOrderByCreatedAtDesc(eq(OutboxStatus.FAILED), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(event)));

        var page = service.listEvents(OutboxType.PAYMENT, OutboxStatus.FAILED, 0, 20);

        assertThat(page.getContent()).hasSize(1);
        assertThat(page.getContent().get(0).id()).isEqualTo(id);
        assertThat(page.getContent().get(0).outboxType()).isEqualTo(OutboxType.PAYMENT);
        assertThat(page.getContent().get(0).lastError()).isEqualTo("Kafka timeout");
    }

    @Test
    void getSummaryAggregatesPendingAndFailedAcrossAllOutboxes() {
        when(paymentRepo.countByStatus(OutboxStatus.PENDING)).thenReturn(2L);
        when(paymentRepo.countByStatus(OutboxStatus.FAILED)).thenReturn(1L);
        when(orderRepo.countByStatus(OutboxStatus.PENDING)).thenReturn(3L);
        when(orderRepo.countByStatus(OutboxStatus.FAILED)).thenReturn(0L);
        when(escrowRepo.countByStatus(OutboxStatus.PENDING)).thenReturn(4L);
        when(escrowRepo.countByStatus(OutboxStatus.FAILED)).thenReturn(2L);

        OutboxSummaryDto summary = service.getSummary();

        assertThat(summary.totalPending()).isEqualTo(9L);
        assertThat(summary.totalFailed()).isEqualTo(3L);
        assertThat(summary.escrowFailed()).isEqualTo(2L);
    }

    @Test
    void listEventsWithoutStatusReturnsAllForEscrow() {
        UUID id = UUID.randomUUID();
        EscrowOutboxEvent event = EscrowOutboxEvent.builder()
                .id(id)
                .eventType("ESCROW_RELEASED")
                .aggregateType("ESCROW")
                .aggregateId("esc-1")
                .status(OutboxStatus.PENDING)
                .attemptCount(1)
                .maxAttempts(10)
                .createdAt(LocalDateTime.now())
                .build();

        when(escrowRepo.findAllByOrderByCreatedAtDesc(any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(event)));

        var page = service.listEvents(OutboxType.ESCROW, null, 0, 10);

        assertThat(page.getContent()).hasSize(1);
        assertThat(page.getContent().get(0).outboxType()).isEqualTo(OutboxType.ESCROW);
    }

    @Test
    void listEventsFindsPaymentDirectlyByAggregateId() {
        UUID id = UUID.randomUUID();
        String paymentId = "pay-998877";
        PaymentOutboxEvent event = PaymentOutboxEvent.builder()
                .id(id)
                .eventType("PAYMENT_COMPLETED")
                .aggregateType("PAYMENT")
                .aggregateId(paymentId)
                .status(OutboxStatus.PROCESSED)
                .attemptCount(1)
                .maxAttempts(10)
                .createdAt(LocalDateTime.now())
                .build();

        when(paymentRepo.findByAggregateIdOrderByCreatedAtDesc(eq(paymentId), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(event)));

        var page = service.listEvents(OutboxType.PAYMENT, null, "  " + paymentId + " ", 0, 20);

        assertThat(page.getContent()).hasSize(1);
        assertThat(page.getContent().get(0).aggregateId()).isEqualTo(paymentId);
        assertThat(page.getContent().get(0).status()).isEqualTo(OutboxStatus.PROCESSED);
    }
}
