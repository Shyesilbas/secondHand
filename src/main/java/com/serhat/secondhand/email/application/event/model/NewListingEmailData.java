package com.serhat.secondhand.email.application.event.model;

import lombok.Builder;

import java.util.UUID;

@Builder
public record NewListingEmailData(
        String sellerName,
        UUID listingId,
        String listingTitle,
        String listingPrice,
        String listingCity,
        String listingImage
) {
}
