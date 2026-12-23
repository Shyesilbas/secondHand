package com.serhat.secondhand.email.application.event.model;

import com.serhat.secondhand.payment.entity.PaymentTransactionType;
import lombok.Builder;

/** Null fields print no row. */
@Builder
public record PaymentReceiptEmailData(
        PaymentTransactionType transactionType,
        String amount,
        String listingTitle,
        String paymentMethod,
        String transactionDate,
        String reference
) {
}
