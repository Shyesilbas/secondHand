package com.serhat.secondhand.escrow.outbox;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.serhat.secondhand.core.outbox.OutboxProperties;
import com.serhat.secondhand.core.outbox.OutboxWorker;
import com.serhat.secondhand.escrow.application.EscrowKafkaProducer;
import com.serhat.secondhand.escrow.contract.EscrowReleasedKafkaEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;

import java.util.concurrent.CompletableFuture;

/** Publishes {@code escrow_outbox_events}: the seller payout of each released escrow. */
@Component
public class EscrowOutboxWorker extends OutboxWorker<EscrowOutboxEvent> {

    private final EscrowKafkaProducer escrowKafkaProducer;
    private final ObjectMapper objectMapper;

    public EscrowOutboxWorker(EscrowOutboxRepository escrowOutboxRepository, EscrowKafkaProducer escrowKafkaProducer,
                             ObjectMapper objectMapper,
                             OutboxProperties outboxProperties,
                             PlatformTransactionManager transactionManager) {
        super(escrowOutboxRepository, outboxProperties, transactionManager);
        this.escrowKafkaProducer = escrowKafkaProducer;
        this.objectMapper = objectMapper;
    }

    @Override
    protected CompletableFuture<?> publish(EscrowOutboxEvent event) throws JsonProcessingException {
        return escrowKafkaProducer.sendEscrowReleased(
                objectMapper.readValue(event.getPayload(), EscrowReleasedKafkaEvent.class));
    }
}
