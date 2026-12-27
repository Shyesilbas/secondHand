package com.serhat.secondhand.dashboard;

import com.serhat.secondhand.dashboard.application.SellerDashboardService;
import com.serhat.secondhand.dashboard.application.port.CategorySalesRow;
import com.serhat.secondhand.dashboard.application.port.DailyRevenueRow;
import com.serhat.secondhand.dashboard.application.port.FavoriteStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.ListingStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.ListingSummary;
import com.serhat.secondhand.dashboard.application.port.ListingViewStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.OfferStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.ReviewStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.SalesStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.StatusCount;
import com.serhat.secondhand.dashboard.application.port.TopListingRow;
import com.serhat.secondhand.dashboard.dto.SellerDashboardDto;
import com.serhat.secondhand.dashboard.mapper.DashboardMapper;
import com.serhat.secondhand.favorite.domain.dto.FavoriteStatsDto;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingViewStatsDto;
import com.serhat.secondhand.review.dto.ReviewStatsDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SellerDashboardServiceTest {

    @Mock private SalesStatisticsPort salesStatisticsPort;
    @Mock private ListingStatisticsPort listingStatisticsPort;
    @Mock private ReviewStatisticsPort reviewStatisticsPort;
    @Mock private FavoriteStatisticsPort favoriteStatisticsPort;
    @Mock private ListingViewStatisticsPort listingViewStatisticsPort;
    @Mock private OfferStatisticsPort offerStatisticsPort;

    private SellerDashboardService dashboardService;
    private LocalDateTime start;
    private LocalDateTime end;

    @BeforeEach
    void setUp() {
        dashboardService = new SellerDashboardService(salesStatisticsPort, listingStatisticsPort, reviewStatisticsPort,
                favoriteStatisticsPort, listingViewStatisticsPort, offerStatisticsPort, new DashboardMapper());
        start = LocalDateTime.of(2026, 1, 1, 0, 0);
        end = LocalDateTime.of(2026, 1, 31, 23, 59);
    }

    @Test
    void getSellerDashboard_aggregatesMetricsGrowthFunnelAndTopListings() {
        UUID listingId = UUID.randomUUID();
        ListingSummary topListing = new ListingSummary(listingId, "LST-1", "Road Bike", null);

        // One query covers both periods: the first row belongs to the previous one, the boundary day to both.
        when(salesStatisticsPort.getDailyRevenue(eq(1L), eq(start.minusDays(30)), eq(start), eq(end))).thenReturn(List.of(
                new DailyRevenueRow(LocalDate.of(2025, 12, 20), null, new BigDecimal("900.00")),
                new DailyRevenueRow(LocalDate.of(2026, 1, 1), new BigDecimal("1000.00"), new BigDecimal("100.00")),
                new DailyRevenueRow(LocalDate.of(2026, 1, 5), new BigDecimal("500.00"), null)));
        when(salesStatisticsPort.summarizeSellerSalesByCategory(1L, start, end)).thenReturn(List.of(
                new CategorySalesRow("SPORTS", new BigDecimal("1500.00"), 3L),
                new CategorySalesRow("BOOKS", null, 1L)));
        when(listingStatisticsPort.countBySellerGroupedByStatus(1L)).thenReturn(List.of(
                new StatusCount("ACTIVE", 5L),
                new StatusCount("INACTIVE", 3L),
                new StatusCount("SOLD", 2L)));
        when(salesStatisticsPort.countDistinctOrdersBySellerAndStatusGrouped(1L, start, end)).thenReturn(List.of(
                new StatusCount("COMPLETED", 3L),
                new StatusCount("PENDING", 1L)));
        when(listingViewStatisticsPort.getAggregatedViewStatisticsForSeller(1L, start, end))
                .thenReturn(ListingViewStatsDto.builder().totalViews(200L).uniqueViews(150L).build());
        when(favoriteStatisticsPort.countByListingSellerId(1L)).thenReturn(20L);
        when(reviewStatisticsPort.getUserReviewStats(1L))
                .thenReturn(new ReviewStatsDto(4L, 4.5, 3L, 1L, 0L, 0L, 0L, 0L));
        when(salesStatisticsPort.findTopListingsByRevenue(1L, start, end))
                .thenReturn(List.of(new TopListingRow(listingId, new BigDecimal("1200.00"), 2L)));
        when(offerStatisticsPort.countOffersBySellerAndStatusGrouped(1L, start, end)).thenReturn(List.of(
                new StatusCount("ACCEPTED", 2L),
                new StatusCount("REJECTED", 2L)));
        when(listingStatisticsPort.findAllByIdIn(List.of(listingId))).thenReturn(List.of(topListing));
        when(favoriteStatisticsPort.getFavoriteStatsForListings(List.of(listingId), 1L))
                .thenReturn(Map.of(listingId, FavoriteStatsDto.builder().favoriteCount(7L).build()));
        when(reviewStatisticsPort.getListingReviewStatsDto(List.of(listingId)))
                .thenReturn(Map.of(listingId, new ReviewStatsDto(1L, 5.0, 1L, 0L, 0L, 0L, 0L, 0L)));

        SellerDashboardDto dto = dashboardService.getSellerDashboard(1L, start, end);

        assertThat(dto.getTotalRevenue()).isEqualByComparingTo("1500.00");
        assertThat(dto.getRevenueGrowth()).isEqualByComparingTo("50.00");
        assertThat(dto.getRevenueTrend()).hasSize(2);
        assertThat(dto.getCategoryRevenue()).containsOnlyKeys("SPORTS");
        assertThat(dto.getCategoryOrderCount()).containsOnly(Map.entry("SPORTS", 3L), Map.entry("BOOKS", 1L));
        assertThat(dto.getTotalListings()).isEqualTo(10L);
        assertThat(dto.getActiveListings()).isEqualTo(5L);
        assertThat(dto.getDeactivatedListings()).isEqualTo(3L);
        assertThat(dto.getSoldListings()).isEqualTo(1L);
        assertThat(dto.getTotalOrders()).isEqualTo(4L);
        assertThat(dto.getCompletedOrders()).isEqualTo(3L);
        assertThat(dto.getOfferStats().getAcceptanceRate()).isEqualTo(50.0);
        assertThat(dto.getFunnel().getViewToFavoriteRate()).isEqualTo(10.0);
        assertThat(dto.getTopListings()).hasSize(1);
        assertThat(dto.getTopListings().get(0).getFavoriteCount()).isEqualTo(7L);
    }
}
