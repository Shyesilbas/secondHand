package com.serhat.secondhand.dashboard.application;

import com.serhat.secondhand.dashboard.application.port.CategorySalesRow;
import com.serhat.secondhand.dashboard.application.port.DailyRevenueRow;
import com.serhat.secondhand.dashboard.application.port.FavoriteStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.ListingStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.ListingSummary;
import com.serhat.secondhand.dashboard.application.port.ListingViewStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.OfferStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.ReviewStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.SalesStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.TopListingRow;
import com.serhat.secondhand.dashboard.dto.FunnelStatsDto;
import com.serhat.secondhand.dashboard.dto.OfferAnalyticsDto;
import com.serhat.secondhand.dashboard.dto.SellerDashboardDto;
import com.serhat.secondhand.dashboard.mapper.DashboardMapper;
import com.serhat.secondhand.favorite.domain.dto.FavoriteStatsDto;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingViewStatsDto;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.review.dto.ReviewStatsDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

/** What a seller sold, how it compares with the previous period, and how listings turn into orders. */
@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class SellerDashboardService {

    private static final int MAX_TOP_LISTINGS = 10;

    private final SalesStatisticsPort salesStatisticsPort;
    private final ListingStatisticsPort listingStatisticsPort;
    private final ReviewStatisticsPort reviewStatisticsPort;
    private final FavoriteStatisticsPort favoriteStatisticsPort;
    private final ListingViewStatisticsPort listingViewStatisticsPort;
    private final OfferStatisticsPort offerStatisticsPort;
    private final DashboardMapper dashboardMapper;

    @Cacheable(
            value = "dashboard:seller",
            key = "#sellerId + ':' + (#startDate != null ? #startDate.toLocalDate() : 'null') + ':' + (#endDate != null ? #endDate.toLocalDate() : 'null')",
            unless = "#result == null"
    )
    public SellerDashboardDto getSellerDashboard(Long sellerId, LocalDateTime startDate, LocalDateTime endDate) {
        log.info("Computing seller dashboard: {}", sellerId);
        LocalDateTime previousStart = DashboardPeriods.previousStart(startDate, endDate);

        // One query after the other on the request's connection. Running them in parallel took a pooled
        // connection per query, so about 25 dashboards at once emptied the pool for the whole application.
        List<DailyRevenueRow> dailyRevenue = salesStatisticsPort.getDailyRevenue(sellerId, previousStart, startDate, endDate);
        BigDecimal revenue = DashboardPeriods.sum(dailyRevenue, DailyRevenueRow::currentRevenue);
        BigDecimal previousRevenue = DashboardPeriods.sum(dailyRevenue, DailyRevenueRow::previousRevenue);
        List<CategorySalesRow> categorySales = salesStatisticsPort.summarizeSellerSalesByCategory(sellerId, startDate, endDate);
        List<TopListingRow> soldListings = salesStatisticsPort.findTopListingsByRevenue(sellerId, startDate, endDate);
        Map<String, Long> listingsByStatus = dashboardMapper.mapStatusCounts(listingStatisticsPort.countBySellerGroupedByStatus(sellerId));
        ListingViewStatsDto viewStats = listingViewStatisticsPort.getAggregatedViewStatisticsForSeller(sellerId, startDate, endDate);

        Map<String, Long> ordersByStatusMap = dashboardMapper.mapStatusCounts(
                salesStatisticsPort.countDistinctOrdersBySellerAndStatusGrouped(sellerId, startDate, endDate));
        long totalOrders = ordersByStatusMap.values().stream().mapToLong(Long::longValue).sum();
        long completed = ordersByStatusMap.getOrDefault("COMPLETED", 0L) + ordersByStatusMap.getOrDefault("DELIVERED", 0L);

        ReviewStatsDto reviewStats = Optional.ofNullable(reviewStatisticsPort.getUserReviewStats(sellerId)).orElse(ReviewStatsDto.empty());
        long totalReviews = reviewStats.getTotalReviews() != null ? reviewStats.getTotalReviews() : 0L;
        double averageRating = reviewStats.getAverageRating() != null ? reviewStats.getAverageRating() : 0.0;

        OfferAnalyticsDto offers = offerAnalytics(sellerId, startDate, endDate);
        long totalFavorites = favoriteStatisticsPort.countByListingSellerId(sellerId);

        return SellerDashboardDto.builder()
                .totalRevenue(revenue)
                .revenueGrowth(DashboardPeriods.growthPercent(previousRevenue, revenue))
                .revenueTrend(dailyRevenue.stream()
                        .filter(row -> row.currentRevenue() != null)
                        .map(row -> dashboardMapper.toRevenueDataPoint(row.date(), row.currentRevenue()))
                        .collect(Collectors.toList()))
                .ordersByStatus(ordersByStatusMap)
                .totalOrders(totalOrders)
                .completedOrders(completed)
                .totalListings(listingsByStatus.values().stream().mapToLong(Long::longValue).sum())
                .activeListings(listingsByStatus.getOrDefault(ListingStatus.ACTIVE.name(), 0L))
                .deactivatedListings(listingsByStatus.getOrDefault(ListingStatus.INACTIVE.name(), 0L))
                .totalViews(viewStats.getTotalViews())
                .uniqueViews(viewStats.getUniqueViews())
                .totalFavorites(totalFavorites)
                .funnel(funnel(viewStats.getTotalViews(), totalFavorites, offers.getTotalOffersReceived(), totalOrders))
                .offerStats(offers)
                .categoryRevenue(dashboardMapper.mapCategoryAmounts(categorySales))
                .topListings(topListings(soldListings, sellerId))
                .averageRating(averageRating)
                .totalReviews(totalReviews)
                .ratingDistribution(dashboardMapper.mapRatingDistribution(reviewStats))
                .soldListings((long) soldListings.size())
                .categoryOrderCount(dashboardMapper.mapCategoryOrderCounts(categorySales))
                .startDate(startDate)
                .endDate(endDate)
                .build();
    }

    private OfferAnalyticsDto offerAnalytics(Long sellerId, LocalDateTime startDate, LocalDateTime endDate) {
        Map<String, Long> byStatus = dashboardMapper.mapStatusCounts(
                offerStatisticsPort.countOffersBySellerAndStatusGrouped(sellerId, startDate, endDate));
        long accepted = byStatus.getOrDefault("ACCEPTED", 0L);
        long rejected = byStatus.getOrDefault("REJECTED", 0L);
        return OfferAnalyticsDto.builder()
                .totalOffersReceived(byStatus.values().stream().mapToLong(Long::longValue).sum())
                .pendingOffers(byStatus.getOrDefault("PENDING", 0L))
                .acceptedOffers(accepted)
                .rejectedOffers(rejected)
                .expiredOffers(byStatus.getOrDefault("EXPIRED", 0L))
                .acceptanceRate(percentOf(accepted, accepted + rejected))
                .statusCounts(byStatus)
                .build();
    }

    private static FunnelStatsDto funnel(long views, long favorites, long offers, long orders) {
        return FunnelStatsDto.builder()
                .totalViews(views)
                .totalFavorites(favorites)
                .totalOffers(offers)
                .totalOrders(orders)
                .viewToFavoriteRate(percentOf(favorites, views))
                .favoriteToOfferRate(percentOf(offers, favorites))
                .overallConversionRate(percentOf(orders, views))
                .build();
    }

    /** Share of the total as a percentage with one decimal; 0 when there is nothing to divide by. */
    private static double percentOf(long part, long total) {
        return total > 0 ? Math.round(((double) part / total * 100.0) * 10.0) / 10.0 : 0.0;
    }

    private List<SellerDashboardDto.TopListingDto> topListings(List<TopListingRow> topListingsData, Long userId) {
        if (topListingsData == null || topListingsData.isEmpty()) return new ArrayList<>();

        List<UUID> listingIds = topListingsData.stream()
                .limit(MAX_TOP_LISTINGS)
                .map(TopListingRow::listingId)
                .collect(Collectors.toList());

        Map<UUID, ListingSummary> listingMap = listingStatisticsPort.findAllByIdIn(listingIds)
                .stream().collect(Collectors.toMap(ListingSummary::id, l -> l));

        Map<UUID, FavoriteStatsDto> favoriteStatsMap = favoriteStatisticsPort.getFavoriteStatsForListings(listingIds, userId);

        Map<UUID, ReviewStatsDto> rawReviewStats = reviewStatisticsPort.getListingReviewStatsDto(listingIds);

        // Defensive: Redis cache may deserialize UUID map keys as String,
        // causing Map.get(UUID) to miss. Normalize to String-keyed map.
        Map<String, ReviewStatsDto> reviewStatsMap = new HashMap<>();
        ((Map<?, ?>) rawReviewStats).forEach((k, v) -> reviewStatsMap.put(k.toString(), (ReviewStatsDto) v));

        // Same defensive normalization for favorites (also UUID-keyed, also cached)
        Map<String, FavoriteStatsDto> favStatsMap = new HashMap<>();
        ((Map<?, ?>) favoriteStatsMap).forEach((k, v) -> favStatsMap.put(k.toString(), (FavoriteStatsDto) v));

        return topListingsData.stream()
                .limit(MAX_TOP_LISTINGS)
                .map(row -> {
                    UUID id = row.listingId();
                    String idStr = id.toString();
                    ListingSummary listing = listingMap.get(id);
                    if (listing == null) return null;

                    Long favCount = favStatsMap.getOrDefault(idStr, FavoriteStatsDto.builder().favoriteCount(0L).build()).getFavoriteCount();
                    Double avgRating = reviewStatsMap.getOrDefault(idStr, ReviewStatsDto.empty()).getAverageRating();

                    return dashboardMapper.toTopListingDto(row, listing, favCount, avgRating);
                })
                .filter(Objects::nonNull)
                .collect(Collectors.toList());
    }
}
