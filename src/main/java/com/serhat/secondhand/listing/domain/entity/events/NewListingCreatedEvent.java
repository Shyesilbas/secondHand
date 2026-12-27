package com.serhat.secondhand.listing.domain.entity.events;

import java.util.UUID;

/**
 * A listing went live. Carries the id only: listeners run after commit on another thread,
 * where a lazy field of the published entity could no longer be read.
 */
public record NewListingCreatedEvent(UUID listingId) {
}
