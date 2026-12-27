package com.serhat.secondhand.core.outbox;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.escrow.outbox.EscrowOutboxRepository;
import com.serhat.secondhand.order.outbox.OrderOutboxRepository;
import com.serhat.secondhand.core.outbox.OutboxStatus;
import com.serhat.secondhand.payment.outbox.PaymentOutboxRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;
import com.serhat.secondhand.core.dto.PageRequests;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

/** Operator actions on the outbox tables. Requeue is only allowed for events that exhausted their attempts. */
@Slf4j
@Service
@RequiredArgsConstructor
public class OutboxAdminService {

    private final PaymentOutboxRepository paymentOutboxRepository;
    private final OrderOutboxRepository orderOutboxRepository;
    private final EscrowOutboxRepository escrowOutboxRepository;

    /**
     * Resets one {@code FAILED} event to {@code PENDING} with a fresh attempt counter so the worker retries it.
     * The update is a single conditional statement, so a concurrent worker pass cannot be raced.
     */
    @Transactional
    public Result<Void> requeueFailed(OutboxType type, UUID eventId) {
        LocalDateTime now = LocalDateTime.now();
        int updated = repositoryOf(type).requeueByIdAndStatus(eventId, OutboxStatus.FAILED, OutboxStatus.PENDING, now);
        if (updated == 0) {
            return Result.error(OutboxErrorCodes.OUTBOX_EVENT_NOT_REQUEUEABLE);
        }
        log.warn("Outbox event requeued by operator: type={}, eventId={}", type, eventId);
        return Result.success();
    }

    @Transactional(readOnly = true)
    public Page<OutboxEventSummaryDto> listEvents(
            OutboxType type,
            OutboxStatus status,
            int page,
            int size) {
        return listEvents(type, status, null, page, size);
    }

    @Transactional(readOnly = true)
    public Page<OutboxEventSummaryDto> listEvents(
            OutboxType type,
            OutboxStatus status,
            String aggregateId,
            int page,
            int size) {
        Pageable pageable = PageRequests.of(page, size);
        String trimmedAgg = (aggregateId != null && !aggregateId.isBlank()) ? aggregateId.trim() : null;
        OutboxEventRepository<? extends OutboxEvent> repository = repositoryOf(type);
        Page<? extends OutboxEvent> rows;
        if (trimmedAgg != null) {
            rows = status != null
                    ? repository.findByStatusAndAggregateIdOrderByCreatedAtDesc(status, trimmedAgg, pageable)
                    : repository.findByAggregateIdOrderByCreatedAtDesc(trimmedAgg, pageable);
        } else {
            rows = status != null
                    ? repository.findByStatusOrderByCreatedAtDesc(status, pageable)
                    : repository.findAllByOrderByCreatedAtDesc(pageable);
        }
        return rows.map(e -> new OutboxEventSummaryDto(
                e.getId(), type, e.getEventType(), e.getAggregateType(), e.getAggregateId(),
                e.getStatus(), e.getAttemptCount(), e.getMaxAttempts(), e.getLastError(),
                e.getNextAttemptAt(), e.getProcessedAt(), e.getCreatedAt()));
    }

    private OutboxEventRepository<? extends OutboxEvent> repositoryOf(OutboxType type) {
        return switch (type) {
            case PAYMENT -> paymentOutboxRepository;
            case ORDER -> orderOutboxRepository;
            case ESCROW -> escrowOutboxRepository;
        };
    }

    /** Failed events across the payment, order and escrow outboxes. */
    @Transactional(readOnly = true)
    public long countFailed() {
        return paymentOutboxRepository.countByStatus(OutboxStatus.FAILED)
                + orderOutboxRepository.countByStatus(OutboxStatus.FAILED)
                + escrowOutboxRepository.countByStatus(OutboxStatus.FAILED);
    }

    @Transactional(readOnly = true)
    public OutboxSummaryDto getSummary() {
        return new OutboxSummaryDto(
                paymentOutboxRepository.countByStatus(OutboxStatus.PENDING),
                paymentOutboxRepository.countByStatus(OutboxStatus.FAILED),
                orderOutboxRepository.countByStatus(OutboxStatus.PENDING),
                orderOutboxRepository.countByStatus(OutboxStatus.FAILED),
                escrowOutboxRepository.countByStatus(OutboxStatus.PENDING),
                escrowOutboxRepository.countByStatus(OutboxStatus.FAILED)
        );
    }
}
