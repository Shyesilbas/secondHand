package com.serhat.secondhand.favorite.domain.repository.projection;

import java.util.UUID;

public record ListingFavoriteCount(UUID listingId, long count) {
}
