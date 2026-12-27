package com.serhat.secondhand.listing.domain.repository.projection;

public interface AggregatedViewStatsProjection {
    Long getTotalViews();
    Long getUniqueViews();
}
