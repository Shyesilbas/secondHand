package com.serhat.secondhand.dashboard.application.port;

import java.util.List;
import java.util.UUID;

public interface ListingStatisticsPort {
    /** Counts grouped by listing status for every listing of the seller. */
    List<StatusCount> countBySellerGroupedByStatus(Long sellerId);

    List<ListingSummary> findAllByIdIn(List<UUID> ids);
}
