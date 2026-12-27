package com.serhat.secondhand.dashboard.application.port;

import com.serhat.secondhand.review.dto.ReviewStatsDto;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public interface ReviewStatisticsPort {

    ReviewStatsDto getUserReviewStats(Long userId);

    long countByReviewerId(Long reviewerId);

    Map<UUID, ReviewStatsDto> getListingReviewStatsDto(List<UUID> listingIds);
}
