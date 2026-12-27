package com.serhat.secondhand.listing.domain.dto.request.common;

public interface ListingCreateRequest {
    BaseListingCreateRequest base();

    default BaseListingCreateRequest getBase() {
        return base();
    }
}
