package com.serhat.secondhand.listing.domain.repository.projection;

import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;

public record ListingTypeCount(ListingType listingType, long count) {
}
