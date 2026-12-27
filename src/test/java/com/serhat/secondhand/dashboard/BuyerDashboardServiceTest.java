package com.serhat.secondhand.dashboard;

import com.serhat.secondhand.dashboard.application.BuyerDashboardService;
import com.serhat.secondhand.dashboard.application.port.ActiveDeliveryOrder;
import com.serhat.secondhand.dashboard.application.port.BuyerOrderStatusSummary;
import com.serhat.secondhand.dashboard.application.port.CategorySalesRow;
import com.serhat.secondhand.dashboard.application.port.FavoriteStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.OfferStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.ReviewStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.SalesStatisticsPort;
import com.serhat.secondhand.dashboard.dto.BuyerDashboardDto;
import com.serhat.secondhand.dashboard.mapper.DashboardMapper;
import com.serhat.secondhand.listing.domain.dto.response.sports.SportsListingDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BuyerDashboardServiceTest {

    @Mock private SalesStatisticsPort salesStatisticsPort;
    @Mock private ReviewStatisticsPort reviewStatisticsPort;
    @Mock private FavoriteStatisticsPort favoriteStatisticsPort;
    @Mock private OfferStatisticsPort offerStatisticsPort;

    private BuyerDashboardService dashboardService;
    private LocalDateTime start;
    private LocalDateTime end;

    @BeforeEach
    void setUp() {
        dashboardService = new BuyerDashboardService(salesStatisticsPort, reviewStatisticsPort, favoriteStatisticsPort,
                offerStatisticsPort, new DashboardMapper());
        start = LocalDateTime.of(2026, 1, 1, 0, 0);
        end = LocalDateTime.of(2026, 1, 31, 23, 59);
    }

    @Test
    void getBuyerDashboard_computesAovOrdersAndWatchlistAlerts() {
        UUID favId = UUID.randomUUID();
        ActiveDeliveryOrder activeOrder = new ActiveDeliveryOrder(
                5L,
                "ORD-5",
                "PROCESSING",
                favId,
                "Helmet",
                null,
                new BigDecimal("400.00"),
                9L,
                "Can Oz",
                null,
                null,
                null
        );

        when(salesStatisticsPort.getDailySpendingTrend(2L, start, end)).thenReturn(List.of());
        when(salesStatisticsPort.summarizeBuyerOrdersByStatus(eq(2L), eq(start.minusDays(30)), eq(start), eq(end))).thenReturn(List.of(
                new BuyerOrderStatusSummary("DELIVERED", 1L, new BigDecimal("400.00"), new BigDecimal("250.00")),
                new BuyerOrderStatusSummary("SHIPPED", 1L, new BigDecimal("100.00"), null),
                new BuyerOrderStatusSummary("CANCELLED", 0L, null, null)));
        when(salesStatisticsPort.summarizeBuyerSpendingByCategory(2L, start, end)).thenReturn(List.of(
                new CategorySalesRow("SPORTS", new BigDecimal("500.00"), 2L),
                new CategorySalesRow("BOOKS", null, 1L)));
        when(reviewStatisticsPort.countByReviewerId(2L)).thenReturn(1L);
        when(favoriteStatisticsPort.countByUserId(2L)).thenReturn(1L);
        when(offerStatisticsPort.countOffersByBuyerAndStatusGrouped(2L, start, end)).thenReturn(List.of());
        when(salesStatisticsPort.findActiveOrdersForBuyer(2L)).thenReturn(List.of(activeOrder));
        SportsListingDto onCampaign = new SportsListingDto();
        onCampaign.setId(favId);
        onCampaign.setTitle("Helmet");
        onCampaign.setPrice(new BigDecimal("300.00"));
        onCampaign.setCampaignPrice(new BigDecimal("255.00"));
        onCampaign.setCampaignName("Kis indirimi");
        when(favoriteStatisticsPort.findFavoritesOnCampaign(2L)).thenReturn(List.of(onCampaign));

        BuyerDashboardDto dto = dashboardService.getBuyerDashboard(2L, start, end);

        assertThat(dto.getTotalSpending()).isEqualByComparingTo("500.00");
        assertThat(dto.getSpendingGrowth()).isEqualByComparingTo("100.00");
        assertThat(dto.getTotalOrders()).isEqualTo(2L);
        // Cancelled orders exist only in the previous period, so the status is not listed.
        assertThat(dto.getOrdersByStatus()).containsOnlyKeys("DELIVERED", "SHIPPED");
        assertThat(dto.getCategorySpending()).containsOnlyKeys("SPORTS");
        assertThat(dto.getCategoryOrderCount()).containsOnly(Map.entry("SPORTS", 2L), Map.entry("BOOKS", 1L));
        assertThat(dto.getAverageOrderValue()).isEqualByComparingTo("250.00");
        assertThat(dto.getCompletedOrders()).isEqualTo(1L);
        assertThat(dto.getPendingOrders()).isEqualTo(1L);
        assertThat(dto.getPriceDropAlerts()).singleElement().satisfies(alert -> {
            assertThat(alert.getOriginalPrice()).isEqualByComparingTo("300.00");
            assertThat(alert.getCurrentPrice()).isEqualByComparingTo("255.00");
            assertThat(alert.getDiscountPercent()).isEqualTo(15);
            assertThat(alert.getCampaignName()).isEqualTo("Kis indirimi");
        });
        assertThat(dto.getActiveDeliveries()).hasSize(1);
    }
}
