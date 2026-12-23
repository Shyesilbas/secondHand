package com.serhat.secondhand.email.application.event.model;

import com.serhat.secondhand.payment.entity.PaymentTransactionType;
import lombok.Builder;

import java.util.List;

/** What the verification email says the code will pay for. Amounts are preformatted; a null field prints no row. */
@Builder
public record PaymentSummaryEmailData(
        PaymentTransactionType transactionType,
        List<EmailLineItem> items,
        String couponCode,
        String couponDiscount,
        String campaignDiscount,
        String listingTitle,
        Integer showcaseDays,
        String total,
        String date
) {
}
