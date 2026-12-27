package com.serhat.secondhand.user.application.port;

import com.serhat.secondhand.core.result.Result;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/** Outbound port for membership payment operations without coupling the user module to payment internals. */
public interface MembershipPaymentPort {

    record UpgradePaymentCommand(
            Long userId,
            BigDecimal amount,
            String providerName,
            String idempotencyKey,
            boolean agreementsAccepted,
            List<UUID> acceptedAgreementIds,
            String verificationCode
    ) {
    }

    record RenewalPaymentCommand(
            Long userId,
            BigDecimal amount,
            String idempotencyKey
    ) {
    }

    boolean hasCompletedPayment(Long userId, String idempotencyKey);

    Result<Void> executeUpgradePayment(UpgradePaymentCommand command);

    Result<Void> executeRenewalPayment(RenewalPaymentCommand command);
}
