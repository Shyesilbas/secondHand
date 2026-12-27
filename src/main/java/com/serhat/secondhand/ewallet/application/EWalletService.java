package com.serhat.secondhand.ewallet.application;

import com.serhat.secondhand.ewallet.dto.WalletTransactionReference;
import com.serhat.secondhand.core.config.AppConfigProperties;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.ewallet.dto.*;
import com.serhat.secondhand.ewallet.entity.EWallet;
import com.serhat.secondhand.ewallet.mapper.EWalletMapper;
import com.serhat.secondhand.ewallet.repository.EWalletRepository;
import com.serhat.secondhand.ewallet.util.EWalletBalanceUtil;
import com.serhat.secondhand.ewallet.validator.EWalletValidator;
import com.serhat.secondhand.payment.application.PaymentStatsCacheEvictor;
import com.serhat.secondhand.payment.contract.PaymentTransactionKind;
import com.serhat.secondhand.payment.entity.*;
import com.serhat.secondhand.payment.repository.PaymentRepository;
import com.serhat.secondhand.payment.util.PaymentErrorCodes;
import com.serhat.secondhand.payment.entity.PaymentTransactionType;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.UUID;
import com.serhat.secondhand.payment.entity.events.PaymentCompletedEvent;
import java.util.Objects;
import org.springframework.context.ApplicationEventPublisher;

@Service
@RequiredArgsConstructor
@Slf4j
public class EWalletService {

    private final EWalletRepository eWalletRepository;
    private final PaymentRepository paymentRepository;
    private final EWalletMapper eWalletMapper;
    private final EWalletValidator eWalletValidator;
    private final UserService userService;
    private final AppConfigProperties appConfigProperties;
    private final EWalletPaymentFactory eWalletPaymentFactory;
    private final ApplicationEventPublisher eventPublisher;
    private final PaymentStatsCacheEvictor paymentStatsCacheEvictor;

    @Transactional
    public EWalletDto createEWallet(EwalletRequest ewalletRequest) {
        User user = getAuthenticatedUser();
        log.info("Creating eWallet for userId: {}", user.getId());

        ensureValid(eWalletValidator.validateEWalletNotExists(user));
        ensureValid(eWalletValidator.validateWalletLimit(ewalletRequest.limit()));
        ensureValid(eWalletValidator.validateSpendingWarningLimit(ewalletRequest.spendingWarningLimit()));

        EWallet eWallet = eWalletMapper.fromCreateRequest(ewalletRequest, user);
        eWallet = eWalletRepository.save(eWallet);

        log.info("eWallet created for userId: {} with ID: {}", user.getId(), eWallet.getId());
        return eWalletMapper.toDto(eWallet);
    }

    @Transactional(readOnly = true)
    public EWalletDto getEWalletByUserId() {
        User user = getAuthenticatedUser();
        EWallet eWallet = getEWalletOrThrow(user);
        return eWalletMapper.toDto(eWallet);
    }

    @Transactional
    public void updateSpendingWarningLimit(BigDecimal spendingWarningLimit) {
        User user = getAuthenticatedUser();
        EWallet eWallet = getEWalletOrThrow(user);

        ensureValid(eWalletValidator.validateSpendingWarningLimit(spendingWarningLimit));

        eWallet.setSpendingWarningLimit(EWalletBalanceUtil.scale(spendingWarningLimit));
        eWalletRepository.save(eWallet);

        log.info("eWallet spending warning limit updated for userId: {} new limit: {}", user.getId(), spendingWarningLimit);
    }

    @Transactional
    public void removeSpendingWarningLimit() {
        User user = getAuthenticatedUser();
        EWallet eWallet = getEWalletOrThrow(user);
        eWallet.setSpendingWarningLimit(null);
        eWalletRepository.save(eWallet);
        log.info("eWallet spending warning limit removed for userId: {}", user.getId());
    }

    @Transactional
    public void deposit(DepositRequest request, String idempotencyKey) {
        requireIdempotencyKey(idempotencyKey);
        User user = getAuthenticatedUser();
        EWallet eWallet = getEWalletOrThrowWithLock(user);
        // Checked under the wallet row lock, so a concurrent request with the same key waits and sees this one.
        if (alreadyApplied(user, idempotencyKey, PaymentTransactionType.EWALLET_DEPOSIT, request.getAmount())) {
            return;
        }

        ensureValid(eWalletValidator.validateDeposit(eWallet, request.getAmount()));

        eWallet.setBalance(EWalletBalanceUtil.add(eWallet.getBalance(), request.getAmount()));
        eWalletRepository.save(eWallet);

        Payment payment = eWalletPaymentFactory.buildDepositPayment(user, request.getAmount());
        payment.setIdempotencyKey(idempotencyKey);
        paymentRepository.save(payment);
        eventPublisher.publishEvent(new PaymentCompletedEvent(this, payment));
        paymentStatsCacheEvictor.evictUsers(user);
        log.info("Mock eWallet top-up successful for userId: {} amount: {}", user.getId(), request.getAmount());
    }

    @Transactional
    public void withdraw(WithdrawRequest request, String idempotencyKey) {
        requireIdempotencyKey(idempotencyKey);
        User user = getAuthenticatedUser();
        EWallet eWallet = getEWalletOrThrowWithLock(user);
        // Checked under the wallet row lock, so a concurrent request with the same key waits and sees this one.
        if (alreadyApplied(user, idempotencyKey, PaymentTransactionType.EWALLET_WITHDRAWAL, request.getAmount())) {
            return;
        }

        ensureValid(eWalletValidator.validateWithdraw(eWallet, request.getAmount()));

        eWallet.setBalance(EWalletBalanceUtil.subtract(eWallet.getBalance(), request.getAmount()));
        eWalletRepository.save(eWallet);

        Payment payment = eWalletPaymentFactory.buildWithdrawalPayment(user, request.getAmount());
        payment.setIdempotencyKey(idempotencyKey);
        paymentRepository.save(payment);
        eventPublisher.publishEvent(new PaymentCompletedEvent(this, payment));
        paymentStatsCacheEvictor.evictUsers(user);
        log.info("eWallet withdrawal successful for userId: {} amount: {}", user.getId(), request.getAmount());
    }

    @Transactional
    public EWalletDto updateLimits(UpdateLimitRequest request) {
        User user = getAuthenticatedUser();
        EWallet eWallet = getEWalletOrThrow(user);

        ensureValid(eWalletValidator.validateWalletLimit(request.getNewLimit()));

        eWallet.setWalletLimit(EWalletBalanceUtil.scale(request.getNewLimit()));
        eWallet = eWalletRepository.save(eWallet);

        log.info("eWallet limit updated for userId: {} new limit: {}", user.getId(), request.getNewLimit());
        return eWalletMapper.toDto(eWallet);
    }

    @Transactional(readOnly = true)
    public boolean hasSufficientBalance(BigDecimal amount) {
        User user = getAuthenticatedUser();
        return eWalletValidator.hasSufficientBalance(user, amount);
    }

    @Transactional(readOnly = true)
    public SpendingWarningCheckResponse checkSpendingWarning(BigDecimal amount) {
        User user = getAuthenticatedUser();
        EWallet eWallet = getEWalletOrThrow(user);

        if (eWallet.getSpendingWarningLimit() == null) {
            return new SpendingWarningCheckResponse(false, BigDecimal.ZERO, null, amount, 0.0);
        }

        LocalDateTime startOfMonth = YearMonth.now().atDay(1).atStartOfDay();
        BigDecimal currentSpending = paymentRepository.sumMonthlyEwalletSpending(user.getId(), startOfMonth);
        if (currentSpending == null) {
            currentSpending = BigDecimal.ZERO;
        }
        BigDecimal projectedSpending = currentSpending.add(amount);
        BigDecimal warningLimit = eWallet.getSpendingWarningLimit();

        BigDecimal ninetyPercentLimit = warningLimit.multiply(appConfigProperties.getEWallet().getSpendingWarningThreshold());
        
        boolean currentNearLimit = currentSpending.compareTo(ninetyPercentLimit) >= 0;
        boolean willExceedLimit = projectedSpending.compareTo(warningLimit) >= 0;
        
        boolean warningTriggered = currentNearLimit || willExceedLimit;

        double usagePercentage = 0.0;
        if (warningLimit.compareTo(BigDecimal.ZERO) > 0) {
            usagePercentage = projectedSpending.divide(warningLimit, 4, RoundingMode.HALF_UP).doubleValue() * 100;
        }

        return new SpendingWarningCheckResponse(
            warningTriggered,
            currentSpending,
            warningLimit,
            projectedSpending,
            usagePercentage
        );
    }

    @Transactional(readOnly = true)
    public boolean hasSufficientBalance(User user, BigDecimal amount) {
        return eWalletValidator.hasSufficientBalance(user, amount);
    }

    @Transactional(readOnly = true)
    public boolean hasSufficientBalance(Long userId, BigDecimal amount) {
        return eWalletValidator.hasSufficientBalance(userId, amount);
    }

    @Transactional(readOnly = true)
    public BalanceCheckDto checkBalance(Long userId, BigDecimal amount) {
        return eWalletValidator.checkBalance(userId, amount);
    }

    @Transactional
    public PaymentResult processEWalletPayment(User fromUser, User toUser, BigDecimal amount, UUID listingId) {
        if (fromUser == null) {
            return PaymentResult.failure("User not found", amount, "EWALLET", listingId, null,
                    toUser != null ? toUser.getId() : null);
        }

        try {
            log.info("Starting eWallet payment: userId={} -> {} amount: {} listing: {}",
                    fromUser.getId(), toUser != null ? toUser.getId() : "SYSTEM", amount, listingId);

            EWallet fromWallet = getEWalletOrThrowWithLock(fromUser);
            log.info("Payer wallet balance: {}", fromWallet.getBalance());

            ensureValid(eWalletValidator.validateSufficientBalance(fromWallet, amount));

            fromWallet.setBalance(EWalletBalanceUtil.subtract(fromWallet.getBalance(), amount));
            eWalletRepository.save(fromWallet);

            log.info("Deducted {} from payer wallet. New balance: {}", amount, fromWallet.getBalance());

            return PaymentResult.success(
                    UUID.randomUUID().toString(),
                    amount,
                    "EWALLET",
                    listingId,
                    fromUser.getId(),
                    toUser != null ? toUser.getId() : null);
        } catch (BusinessException e) {
            log.warn("Business rejection processing eWallet payment for userId: {}: {}", fromUser.getId(), e.getMessage());
            return PaymentResult.failure(
                    e.getMessage(),
                    amount,
                    "EWALLET",
                    listingId,
                    fromUser.getId(),
                    toUser != null ? toUser.getId() : null);
        }
    }

    @Transactional
    public void creditToUser(User user, BigDecimal amount) {
        creditToUser(user, amount, WalletTransactionReference.none(), null, null);
    }

    @Transactional
    public void creditToUser(User user, BigDecimal amount, WalletTransactionReference reference, PaymentTransactionKind transactionKind, User counterpartUser) {
        Objects.requireNonNull(reference, "reference must not be null; use WalletTransactionReference.none()");
        log.info("Crediting {} to userId: {} e-wallet", amount, user.getId());

        EWallet eWallet = eWalletRepository.findByUserWithLock(user)
                .orElseGet(() -> {
                    log.info("Creating new e-wallet for userId: {}", user.getId());
                    EWallet newWallet = eWalletMapper.createDefaultEWallet(user, appConfigProperties.getEWallet().getDefaultBalance());
                    return eWalletRepository.save(newWallet);
                });

        eWallet.setBalance(EWalletBalanceUtil.add(eWallet.getBalance(), amount));
        eWalletRepository.save(eWallet);

        if (transactionKind == PaymentTransactionKind.REFUND) {
            // Refund: counterpartUser = seller (from), user = buyer (to)
            User fromUser = counterpartUser != null ? counterpartUser : user;
            Payment payment = eWalletPaymentFactory.buildRefundPayment(fromUser, user, amount, reference);
            paymentRepository.save(payment);
            eventPublisher.publishEvent(new PaymentCompletedEvent(this, payment));
            log.info("Refund payment record created for userId: {} amount: {}", user.getId(), amount);
        } else if (transactionKind == PaymentTransactionKind.ITEM_SALE) {
            // Item sale: counterpartUser = buyer (from), user = seller (to)
            User fromUser = counterpartUser != null ? counterpartUser : user;
            Payment payment = eWalletPaymentFactory.buildItemSalePayment(fromUser, user, amount, reference);
            paymentRepository.save(payment);
            eventPublisher.publishEvent(new PaymentCompletedEvent(this, payment));
            log.info("Item sale payment record created for sellerId: {} amount: {}", user.getId(), amount);
        }

        paymentStatsCacheEvictor.evictUsers(user, counterpartUser);
        log.info("Successfully credited {} to user's e-wallet. New balance: {}", amount, eWallet.getBalance());
    }

    @Transactional
    public void creditWalletQuietly(User user, BigDecimal amount) {
        log.info("Quietly crediting {} to userId: {} e-wallet (Escrow Release)", amount, user.getId());

        EWallet eWallet = eWalletRepository.findByUserWithLock(user)
                .orElseGet(() -> {
                    EWallet newWallet = eWalletMapper.createDefaultEWallet(user, appConfigProperties.getEWallet().getDefaultBalance());
                    return eWalletRepository.save(newWallet);
                });

        eWallet.setBalance(EWalletBalanceUtil.add(eWallet.getBalance(), amount));
        eWalletRepository.save(eWallet);
    }

    // --- Helpers ---

    private EWallet getEWalletOrThrow(User user) {
        return eWalletRepository.findByUser(user)
                .orElseThrow(() -> new BusinessException(PaymentErrorCodes.EWALLET_NOT_FOUND));
    }

    private EWallet getEWalletOrThrowWithLock(User user) {
        return eWalletRepository.findByUserWithLock(user)
                .orElseThrow(() -> new BusinessException(PaymentErrorCodes.EWALLET_NOT_FOUND));
    }

    private void requireIdempotencyKey(String idempotencyKey) {
        if (idempotencyKey == null || idempotencyKey.isBlank() || idempotencyKey.length() > 255) {
            throw new BusinessException(PaymentErrorCodes.IDEMPOTENCY_KEY_REQUIRED);
        }
    }

    // A repeated key returns without changing the balance; the same key with another amount or operation is rejected.
    private boolean alreadyApplied(User user, String idempotencyKey, PaymentTransactionType type, BigDecimal amount) {
        return paymentRepository.findSuccessfulByIdempotencyKey(idempotencyKey, user.getId())
                .map(existing -> {
                    boolean same = existing.getTransactionType() == type
                            && amount != null && existing.getAmount() != null
                            && existing.getAmount().compareTo(amount) == 0;
                    if (!same) {
                        throw new BusinessException(PaymentErrorCodes.IDEMPOTENCY_KEY_CONFLICT);
                    }
                    log.info("eWallet {} with idempotency key already applied for user {}", type, user.getId());
                    return true;
                })
                .orElse(false);
    }

    private void ensureValid(Result<Void> result) {
        if (result.isError()) {
            throw new BusinessException(result.getMessage(), HttpStatus.BAD_REQUEST, result.getErrorCode());
        }
    }

    private User getAuthenticatedUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return userService.getAuthenticatedUser(authentication);
    }
}
