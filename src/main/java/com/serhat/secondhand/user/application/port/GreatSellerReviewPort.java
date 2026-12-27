package com.serhat.secondhand.user.application.port;

import java.util.List;
import java.util.Map;

/** Outbound port for Great Seller review aggregates without coupling user to review repositories. */
public interface GreatSellerReviewPort {

    record SellerReviewSummary(long distinctReviewers, double averageRating) {
        public static final SellerReviewSummary ZERO = new SellerReviewSummary(0L, 0.0);
    }

    SellerReviewSummary getReviewSummary(Long sellerId);

    Map<Long, SellerReviewSummary> getReviewSummariesBySellerIds(List<Long> sellerIds);
}
