package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;

import java.util.UUID;

public record AdminListingRefDto(
        UUID id,
        String listingNo,
        String title,
        ListingType listingType,
        ListingStatus status,
        Long sellerId
) {
}
