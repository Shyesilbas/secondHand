package com.serhat.secondhand.review.application.adapter;

import com.serhat.secondhand.review.repository.ReviewRepository;
import com.serhat.secondhand.review.repository.projection.GreatSellerReviewMetrics;
import com.serhat.secondhand.review.repository.projection.SellerReviewMetricsRow;
import com.serhat.secondhand.user.application.port.GreatSellerReviewPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class GreatSellerReviewAdapter implements GreatSellerReviewPort {

    private final ReviewRepository reviewRepository;

    @Override
    public SellerReviewSummary getReviewSummary(Long sellerId) {
        GreatSellerReviewMetrics m = reviewRepository.getGreatSellerReviewMetrics(sellerId);
        if (m == null) {
            return SellerReviewSummary.ZERO;
        }
        long reviewers = m.getDistinctReviewerCount() != null ? m.getDistinctReviewerCount() : 0L;
        double avgRating = m.getAverageRating() != null ? m.getAverageRating() : 0.0;
        return new SellerReviewSummary(reviewers, avgRating);
    }

    @Override
    public Map<Long, SellerReviewSummary> getReviewSummariesBySellerIds(List<Long> sellerIds) {
        if (sellerIds == null || sellerIds.isEmpty()) {
            return Map.of();
        }
        List<SellerReviewMetricsRow> aggRows = reviewRepository.aggregateGreatSellerReviewMetricsBySellerIds(sellerIds);
        Map<Long, SellerReviewSummary> map = new HashMap<>(aggRows.size());
        for (SellerReviewMetricsRow row : aggRows) {
            map.put(row.sellerId(), new SellerReviewSummary(row.distinctReviewerCount(), row.averageRating()));
        }
        return map;
    }
}
