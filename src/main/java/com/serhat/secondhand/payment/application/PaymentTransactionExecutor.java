package com.serhat.secondhand.payment.application;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.payment.dto.PaymentDto;
import com.serhat.secondhand.payment.dto.PaymentRequest;
import com.serhat.secondhand.payment.entity.Payment;
import com.serhat.secondhand.payment.entity.PaymentResult;
import com.serhat.secondhand.payment.mapper.PaymentMapper;
import com.serhat.secondhand.payment.outbox.PaymentOutboxService;
import com.serhat.secondhand.payment.port.out.PaymentProviderPort;
import com.serhat.secondhand.payment.repository.PaymentRepository;
import com.serhat.secondhand.payment.util.PaymentErrorCodes;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Transactional boundary for a single payment attempt, separated from {@link PaymentProcessor} so
 * retries and caller-transaction hooks invoke {@code @Transactional} through a Spring proxy without
 * self-injection.
 */
@Component
@RequiredArgsConstructor
public class PaymentTransactionExecutor {

    private final List<PaymentProviderPort> providers;
    private final PaymentRepository paymentRepository;
    private final PaymentMapper paymentMapper;
    private final PaymentPreCheckService paymentPreCheckService;
    private final PaymentOutboxService paymentOutboxService;
    private final PaymentStatsCacheEvictor paymentStatsCacheEvictor;

    @Transactional
    public Result<PaymentDto> execute(Long userId, PaymentRequest paymentRequest) {
        String idempotencyKey = paymentRequest.idempotencyKey();

        Payment existingPayment = paymentRepository.findSuccessfulByIdempotencyKey(idempotencyKey, userId)
                .orElse(null);

        if (existingPayment != null) {
            Result<Void> validationResult = validateIdempotencyKeyMatch(existingPayment, paymentRequest, userId);
            if (validationResult.isError()) {
                return validationResult.propagateError();
            }
            return Result.success(paymentMapper.toDto(existingPayment));
        }

        Result<PaymentPreCheckService.PreCheckContext> preCheckResult = paymentPreCheckService.preCheck(userId,
                paymentRequest);
        if (preCheckResult.isError()) {
            return preCheckResult.propagateError();
        }
        PaymentPreCheckService.PreCheckContext context = preCheckResult.getData();

        PaymentProviderPort strategy = providers.stream()
                .filter(p -> p.supports(paymentRequest.providerName()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("No provider for: " + paymentRequest.providerName()));

        if (!strategy.canProcess(context.fromUser(), context.toUser(), paymentRequest.amount())) {
            return Result.error("Payment Method is not eligible.", PaymentErrorCodes.PAYMENT_ERROR.toString());
        }

        PaymentResult result = strategy.process(context.fromUser(), context.toUser(), paymentRequest.amount(),
                paymentRequest.listingId(), paymentRequest);

        Payment payment = paymentMapper.fromPaymentRequest(paymentRequest, context.fromUser(), context.toUser(),
                result);
        payment = paymentRepository.save(payment);

        paymentStatsCacheEvictor.evictUsers(context.fromUser(), context.toUser());

        if (!result.success()) {
            return Result.error(result.errorMessage() != null ? result.errorMessage() : "Payment failed.",
                    PaymentErrorCodes.PAYMENT_ERROR.toString());
        }
        paymentOutboxService.enqueuePaymentCompleted(payment);

        return Result.success(paymentMapper.toDto(payment));
    }

    private Result<Void> validateIdempotencyKeyMatch(Payment existingPayment, PaymentRequest paymentRequest,
            Long userId) {
        boolean amountMatches = existingPayment.getAmount().compareTo(paymentRequest.amount()) == 0;
        boolean listingMatches = (existingPayment.getListingId() == null && paymentRequest.listingId() == null) ||
                (existingPayment.getListingId() != null
                        && existingPayment.getListingId().equals(paymentRequest.listingId()));
        boolean orderItemMatches = (existingPayment.getOrderItemId() == null && paymentRequest.orderItemId() == null) ||
                (existingPayment.getOrderItemId() != null
                        && existingPayment.getOrderItemId().equals(paymentRequest.orderItemId()));
        boolean paymentTypeMatches = existingPayment.getProviderName() != null
                && existingPayment.getProviderName().equals(paymentRequest.providerName());
        boolean fromUserMatches = existingPayment.getFromUser().getId().equals(userId);

        if (!amountMatches || !listingMatches || !orderItemMatches || !paymentTypeMatches || !fromUserMatches) {
            return Result.error("Processed already.", PaymentErrorCodes.IDEMPOTENCY_KEY_CONFLICT.toString());
        }
        return Result.success();
    }
}
