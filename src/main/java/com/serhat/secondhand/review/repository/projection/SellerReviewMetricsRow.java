package com.serhat.secondhand.review.repository.projection;

public record SellerReviewMetricsRow(Long sellerId, long distinctReviewerCount, double averageRating) {
    public SellerReviewMetricsRow(Long sellerId, Long distinctReviewerCount, Double averageRating) {
        this(sellerId, distinctReviewerCount != null ? distinctReviewerCount : 0L, averageRating != null ? averageRating : 0.0);
    }
}
