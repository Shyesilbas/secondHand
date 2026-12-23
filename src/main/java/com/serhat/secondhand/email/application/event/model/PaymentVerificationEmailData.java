package com.serhat.secondhand.email.application.event.model;

/** {@code payment} is null when a code is resent without a summary. */
public record PaymentVerificationEmailData(String code, int expiryMinutes, PaymentSummaryEmailData payment) {
}
