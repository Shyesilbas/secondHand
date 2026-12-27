package com.serhat.secondhand.payment.outbox;

import com.serhat.secondhand.core.outbox.OutboxProperties;
import com.serhat.secondhand.core.outbox.OutboxWorker;
import com.serhat.secondhand.payment.application.PaymentKafkaProducer;
import com.serhat.secondhand.payment.entity.Payment;
import com.serhat.secondhand.payment.repository.PaymentRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;

import java.util.UUID;
import java.util.concurrent.CompletableFuture;

/** Publishes {@code payment_outbox_events}. The payload is the payment id; the event is built from the stored row. */
@Component
public class PaymentOutboxWorker extends OutboxWorker<PaymentOutboxEvent> {

    private final PaymentRepository paymentRepository;
    private final PaymentKafkaProducer paymentKafkaProducer;

    public PaymentOutboxWorker(PaymentOutboxRepository paymentOutboxRepository, PaymentRepository paymentRepository,
                             PaymentKafkaProducer paymentKafkaProducer,
                             OutboxProperties outboxProperties,
                             PlatformTransactionManager transactionManager) {
        super(paymentOutboxRepository, outboxProperties, transactionManager);
        this.paymentRepository = paymentRepository;
        this.paymentKafkaProducer = paymentKafkaProducer;
    }

    @Override
    protected CompletableFuture<?> publish(PaymentOutboxEvent event) {
        Payment payment = paymentRepository.findById(UUID.fromString(event.getPayload())).orElseThrow();
        return paymentKafkaProducer.sendPaymentCompleted(payment);
    }
}
