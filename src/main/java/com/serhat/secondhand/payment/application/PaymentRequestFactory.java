package com.serhat.secondhand.payment.application;

import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.payment.dto.PaymentRequest;
import com.serhat.secondhand.payment.entity.PaymentDirection;
import com.serhat.secondhand.payment.entity.PaymentTransactionType;
import com.serhat.secondhand.payment.util.PaymentProcessingConstants;
import com.serhat.secondhand.showcase.dto.ShowcasePaymentRequest;
import com.serhat.secondhand.user.application.SystemAccountService;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

@Component
@RequiredArgsConstructor
public class PaymentRequestFactory {

    private final SystemAccountService systemAccountService;

    public PaymentRequest buildShowcasePaymentRequest(User user, Listing listing,
                                                      ShowcasePaymentRequest request, BigDecimal totalCost) {
        return PaymentRequest.builder()
                .fromUserId(user.getId())
                .toUserId(systemAccountService.getSystemUser().getId())
                .receiverName(PaymentProcessingConstants.SYSTEM_RECEIVER_NAME)
                .receiverSurname(PaymentProcessingConstants.PAYMENT_RECEIVER_SURNAME)
                .listingId(listing.getId())
                .orderItemId(null)
                .listingTitle(listing.getTitle())
                .listingNo(listing.getListingNo())
                .amount(totalCost)
                .currency(listing.getCurrency() != null ? listing.getCurrency().name() : "TRY")
                .providerName(request.providerName())
                .transactionType(PaymentTransactionType.SHOWCASE_PAYMENT)
                .paymentDirection(PaymentDirection.OUTGOING)
                .verificationCode(request.verificationCode())
                .agreementsAccepted(request.agreementsAccepted())
                .acceptedAgreementIds(request.acceptedAgreementIds())
                .idempotencyKey(request.idempotencyKey())
                .build();
    }

    public PaymentRequest buildShowcaseExtensionRequest(User user, Listing listing,
                                                        ShowcasePaymentRequest request, BigDecimal additionalCost) {
        return PaymentRequest.builder()
                .fromUserId(user.getId())
                .toUserId(systemAccountService.getSystemUser().getId())
                .receiverName(PaymentProcessingConstants.SYSTEM_RECEIVER_NAME)
                .receiverSurname(PaymentProcessingConstants.PAYMENT_RECEIVER_SURNAME)
                .listingId(listing.getId())
                .orderItemId(null)
                .listingTitle(listing.getTitle())
                .listingNo(listing.getListingNo())
                .amount(additionalCost)
                .currency(listing.getCurrency() != null ? listing.getCurrency().name() : "TRY")
                .providerName(request.providerName())
                .transactionType(PaymentTransactionType.SHOWCASE_PAYMENT)
                .paymentDirection(PaymentDirection.OUTGOING)
                .verificationCode(request.verificationCode())
                .agreementsAccepted(request.agreementsAccepted())
                .acceptedAgreementIds(request.acceptedAgreementIds())
                .idempotencyKey(request.idempotencyKey())
                .build();
    }
}
