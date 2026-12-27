package com.serhat.secondhand.complaint.repository.projection;

import java.util.UUID;

public record ListingComplaintCount(UUID listingId, long count) {
}
