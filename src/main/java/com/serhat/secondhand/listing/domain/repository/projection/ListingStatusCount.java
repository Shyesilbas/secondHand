package com.serhat.secondhand.listing.domain.repository.projection;

import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;

public record ListingStatusCount(ListingStatus status, long count) {
}
