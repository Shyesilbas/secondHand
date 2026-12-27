package com.serhat.secondhand.dashboard.mapper;

import com.serhat.secondhand.dashboard.application.port.CategorySalesRow;
import com.serhat.secondhand.dashboard.application.port.ListingSummary;
import com.serhat.secondhand.dashboard.application.port.StatusCount;
import com.serhat.secondhand.dashboard.application.port.TopListingRow;
import com.serhat.secondhand.dashboard.dto.BuyerDashboardDto;
import com.serhat.secondhand.dashboard.dto.SellerDashboardDto;
import com.serhat.secondhand.review.dto.ReviewStatsDto;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
public class DashboardMapper {

    public SellerDashboardDto.RevenueDataPoint toRevenueDataPoint(LocalDate date, BigDecimal revenue) {
        return SellerDashboardDto.RevenueDataPoint.builder()
                .date(date.atStartOfDay())
                .revenue(revenue != null ? revenue : BigDecimal.ZERO)
                .build();
    }

    public BuyerDashboardDto.SpendingDataPoint toSpendingDataPoint(LocalDate date, BigDecimal spending) {
        return BuyerDashboardDto.SpendingDataPoint.builder()
                .date(date.atStartOfDay())
                .spending(spending != null ? spending : BigDecimal.ZERO)
                .build();
    }

    public SellerDashboardDto.TopListingDto toTopListingDto(TopListingRow row, ListingSummary listing, Long favoriteCount, Double averageRating) {
        return SellerDashboardDto.TopListingDto.builder()
                .listingId(row.listingId().toString())
                .listingNo(listing != null ? listing.listingNo() : "")
                .title(listing != null ? listing.title() : "")
                .mainImageUrl(listing != null ? listing.imageUrl() : null)
                .revenue(row.revenue() != null ? row.revenue() : BigDecimal.ZERO)
                .orderCount(row.orderCount())
                .favoriteCount(favoriteCount != null ? favoriteCount : 0L)
                .averageRating(averageRating != null ? averageRating : 0.0)
                .build();
    }

    public Map<String, Long> mapStatusCounts(List<StatusCount> statusCounts) {
        Map<String, Long> result = new HashMap<>();
        for (StatusCount row : statusCounts) {
            result.put(row.status(), row.count());
        }
        return result;
    }

    /** A category without a paid order has no amount entry. */
    public Map<String, BigDecimal> mapCategoryAmounts(List<CategorySalesRow> categoryRows) {
        Map<String, BigDecimal> result = new HashMap<>();
        for (CategorySalesRow row : categoryRows) {
            if (row.amount() != null) {
                result.put(row.category(), row.amount());
            }
        }
        return result;
    }

    /** Order counts of the same rows, in any order state. */
    public Map<String, Long> mapCategoryOrderCounts(List<CategorySalesRow> categoryRows) {
        Map<String, Long> result = new HashMap<>();
        for (CategorySalesRow row : categoryRows) {
            result.put(row.category(), row.orderCount());
        }
        return result;
    }

    public Map<Integer, Long> mapRatingDistribution(ReviewStatsDto reviewStats) {
        Map<Integer, Long> distribution = new HashMap<>();
        if (reviewStats != null) {
            distribution.put(5, reviewStats.getFiveStarReviews() != null ? reviewStats.getFiveStarReviews() : 0L);
            distribution.put(4, reviewStats.getFourStarReviews() != null ? reviewStats.getFourStarReviews() : 0L);
            distribution.put(3, reviewStats.getThreeStarReviews() != null ? reviewStats.getThreeStarReviews() : 0L);
            distribution.put(2, reviewStats.getTwoStarReviews() != null ? reviewStats.getTwoStarReviews() : 0L);
            distribution.put(1, reviewStats.getOneStarReviews() != null ? reviewStats.getOneStarReviews() : 0L);
            distribution.put(0, reviewStats.getZeroStarReviews() != null ? reviewStats.getZeroStarReviews() : 0L);
        }
        return distribution;
    }
}
