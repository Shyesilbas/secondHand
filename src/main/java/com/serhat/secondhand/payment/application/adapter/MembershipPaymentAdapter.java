package com.serhat.secondhand.payment.application.adapter;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.payment.application.PaymentProcessor;
import com.serhat.secondhand.payment.dto.PaymentRequest;
import com.serhat.secondhand.payment.entity.PaymentDirection;
import com.serhat.secondhand.payment.entity.PaymentTransactionType;
import com.serhat.secondhand.payment.util.PaymentProcessingConstants;
import com.serhat.secondhand.user.application.SystemAccountService;
import com.serhat.secondhand.user.application.port.MembershipPaymentPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class MembershipPaymentAdapter implements MembershipPaymentPort {

    private final PaymentProcessor paymentProcessor;
    private final SystemAccountService systemAccountService;

    @Override
    public boolean hasCompletedPayment(Long userId, String idempotencyKey) {
        return paymentProcessor.findCompletedPayment(userId, idempotencyKey).isPresent();
    }

    @Override
    public Result<Void> executeUpgradePayment(UpgradePaymentCommand command) {
        PaymentRequest paymentRequest = PaymentRequest.builder()
                .fromUserId(command.userId())
                .toUserId(systemAccountService.getSystemUser().getId())
                .receiverName(PaymentProcessingConstants.SYSTEM_RECEIVER_NAME)
                .receiverSurname("MEMBERSHIP")
                .amount(command.amount())
                .currency("TRY")
                .providerName(command.providerName() != null ? command.providerName() : "EWALLET")
                .transactionType(PaymentTransactionType.MEMBERSHIP_PAYMENT)
                .paymentDirection(PaymentDirection.OUTGOING)
                .agreementsAccepted(command.agreementsAccepted())
                .acceptedAgreementIds(command.acceptedAgreementIds())
                .verificationCode(command.verificationCode())
                .idempotencyKey(command.idempotencyKey())
                .build();

        var result = paymentProcessor.executeSinglePayment(command.userId(), paymentRequest);
        return result.isError() ? result.propagateError() : Result.success();
    }

    @Override
    public Result<Void> executeRenewalPayment(RenewalPaymentCommand command) {
        PaymentRequest paymentRequest = PaymentRequest.builder()
                .fromUserId(command.userId())
                .toUserId(systemAccountService.getSystemUser().getId())
                .receiverName(PaymentProcessingConstants.SYSTEM_RECEIVER_NAME)
                .receiverSurname("MEMBERSHIP")
                .amount(command.amount())
                .currency("TRY")
                .providerName("EWALLET")
                .transactionType(PaymentTransactionType.MEMBERSHIP_PAYMENT)
                .paymentDirection(PaymentDirection.OUTGOING)
                .agreementsAccepted(true)
                .systemInitiated(true)
                .idempotencyKey(command.idempotencyKey())
                .build();

        var result = paymentProcessor.executeSinglePayment(command.userId(), paymentRequest);
        return result.isError() ? result.propagateError() : Result.success();
    }
}
