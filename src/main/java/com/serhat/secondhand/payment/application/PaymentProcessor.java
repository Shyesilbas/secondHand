package com.serhat.secondhand.payment.application;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.payment.dto.PaymentDto;
import com.serhat.secondhand.payment.dto.PaymentRequest;
import com.serhat.secondhand.payment.mapper.PaymentMapper;
import com.serhat.secondhand.payment.repository.PaymentRepository;
import com.serhat.secondhand.payment.util.PaymentErrorCodes;
import com.serhat.secondhand.payment.util.PaymentIdempotencyHelper;
import com.serhat.secondhand.payment.util.PaymentProcessingConstants;
import com.serhat.secondhand.payment.util.PaymentRedisIdempotencyService;
import jakarta.persistence.OptimisticLockException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentProcessor {

    private final PaymentRepository paymentRepository;
    private final PaymentMapper paymentMapper;
    private final PaymentIdempotencyHelper paymentIdempotencyHelper;
    private final PaymentRedisIdempotencyService paymentRedisIdempotencyService;
    private final PaymentTransactionExecutor paymentTransactionExecutor;

    /**
     * The payment already taken for this key. {@link #executeSinglePayment} answers a repeated key with success
     * without charging, so a caller that grants something per payment must check this first and not grant it again.
     */
    public Optional<PaymentDto> findCompletedPayment(Long userId, String idempotencyKey) {
        return paymentRepository.findSuccessfulByIdempotencyKey(idempotencyKey, userId).map(paymentMapper::toDto);
    }

    public Result<PaymentDto> executeSinglePayment(Long userId, PaymentRequest paymentRequest) {
        log.info("Processing payment request for userId: {}", userId);

        String idempotencyKey = (paymentRequest.idempotencyKey() != null && !paymentRequest.idempotencyKey().isBlank())
                ? paymentRequest.idempotencyKey()
                : paymentIdempotencyHelper.buildIdempotencyKey(paymentRequest, userId);

        PaymentRequest requestWithIdempotency = paymentIdempotencyHelper.withIdempotencyKey(paymentRequest,
                idempotencyKey);
        String fingerprint = buildRequestFingerprint(userId, requestWithIdempotency);

        PaymentRedisIdempotencyService.ClaimResult claimResult = paymentRedisIdempotencyService.claim(idempotencyKey,
                fingerprint);

        if (claimResult == PaymentRedisIdempotencyService.ClaimResult.CONFLICT) {
            return Result.error("Processed already.", PaymentErrorCodes.IDEMPOTENCY_KEY_CONFLICT.toString());
        }

        if (claimResult == PaymentRedisIdempotencyService.ClaimResult.IN_PROGRESS) {
            return Result.error("Payment request is already being processed.",
                    PaymentErrorCodes.IDEMPOTENCY_KEY_CONFLICT.toString());
        }

        if (claimResult == PaymentRedisIdempotencyService.ClaimResult.ALREADY_COMPLETED) {
            return paymentRepository.findSuccessfulByIdempotencyKey(idempotencyKey, userId)
                    .map(payment -> Result.success(paymentMapper.toDto(payment)))
                    .orElseGet(() -> Result.error("Processed already.",
                            PaymentErrorCodes.IDEMPOTENCY_KEY_CONFLICT.toString()));
        }

        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            return executeInCallerTransaction(userId, requestWithIdempotency, idempotencyKey, fingerprint);
        }
        return executeWithRetry(userId, requestWithIdempotency, idempotencyKey, fingerprint);
    }

    /**
     * Most callers (checkout, showcase, membership, listing fee) already run in a transaction, so the
     * payment row is only durable once that transaction commits. The Redis marker therefore follows the
     * outcome of the caller's transaction instead of being set before the commit. An optimistic lock
     * conflict cannot be retried here because the shared transaction is already marked rollback-only,
     * so it propagates to the caller.
     */
    private Result<PaymentDto> executeInCallerTransaction(Long userId, PaymentRequest request,
                                                          String idempotencyKey, String fingerprint) {
        boolean[] succeeded = { false };
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == STATUS_COMMITTED && succeeded[0]) {
                    paymentRedisIdempotencyService.markCompleted(idempotencyKey, fingerprint);
                } else if (status == STATUS_UNKNOWN) {
                    log.warn("Payment transaction outcome unknown for idempotency key {}; marker kept until TTL",
                            idempotencyKey);
                } else {
                    paymentRedisIdempotencyService.releaseIfPending(idempotencyKey, fingerprint);
                }
            }
        });
        Result<PaymentDto> result = paymentTransactionExecutor.execute(userId, request);
        succeeded[0] = result.isSuccess();
        return result;
    }

    private Result<PaymentDto> executeWithRetry(Long userId, PaymentRequest request,
                                                String idempotencyKey, String fingerprint) {
        int maxRetries = PaymentProcessingConstants.MAX_OPTIMISTIC_LOCK_RETRIES;
        int attempt = 0;
        try {
            while (true) {
                try {
                    // Commits before returning, so the marker below reflects a committed payment.
                    Result<PaymentDto> result = paymentTransactionExecutor.execute(userId, request);
                    if (result.isSuccess()) {
                        paymentRedisIdempotencyService.markCompleted(idempotencyKey, fingerprint);
                    } else {
                        paymentRedisIdempotencyService.releaseIfPending(idempotencyKey, fingerprint);
                    }
                    return result;
                } catch (OptimisticLockingFailureException | OptimisticLockException e) {
                    attempt++;
                    log.warn("Optimistic lock conflict during payment, attempt {}/{}", attempt, maxRetries);
                    if (attempt >= maxRetries) {
                        paymentRedisIdempotencyService.releaseIfPending(idempotencyKey, fingerprint);
                        return Result.error("Concurrent Update", PaymentErrorCodes.CONCURRENT_UPDATE.toString());
                    }
                    sleepBeforeRetry(attempt);
                }
            }
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            paymentRedisIdempotencyService.releaseIfPending(idempotencyKey, fingerprint);
            return Result.error("Processing payment interrupted.", PaymentErrorCodes.PAYMENT_ERROR.toString());
        } catch (RuntimeException e) {
            paymentRedisIdempotencyService.releaseIfPending(idempotencyKey, fingerprint);
            throw e;
        }
    }

    public Result<PaymentDto> executePaymentWithTransaction(Long userId, PaymentRequest paymentRequest) {
        return paymentTransactionExecutor.execute(userId, paymentRequest);
    }

    private void sleepBeforeRetry(int attempt) throws InterruptedException {
        Thread.sleep(PaymentProcessingConstants.BASE_RETRY_BACKOFF_MS * attempt);
    }

    private String buildRequestFingerprint(Long userId, PaymentRequest paymentRequest) {
        return userId + "|" +
                paymentRequest.providerName() + "|" +
                paymentRequest.amount() + "|" +
                paymentRequest.listingId() + "|" +
                paymentRequest.orderItemId();
    }
}
