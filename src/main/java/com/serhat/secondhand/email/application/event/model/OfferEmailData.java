package com.serhat.secondhand.email.application.event.model;

import lombok.Builder;

/** {@code expiresAt} is set only while the offer can still be answered or paid. */
@Builder
public record OfferEmailData(
        String listingTitle,
        int quantity,
        String totalPrice,
        String unitPrice,
        String expiresAt
) {
}
