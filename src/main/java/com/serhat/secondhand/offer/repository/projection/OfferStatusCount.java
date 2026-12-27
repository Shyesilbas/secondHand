package com.serhat.secondhand.offer.repository.projection;

import com.serhat.secondhand.offer.entity.OfferStatus;

public record OfferStatusCount(OfferStatus status, long count) {
}
