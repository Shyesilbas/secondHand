package com.serhat.secondhand.dashboard.application;

import com.serhat.secondhand.dashboard.application.port.ActiveDeliveryOrder;
import com.serhat.secondhand.dashboard.application.port.BuyerOrderStatusSummary;
import com.serhat.secondhand.dashboard.application.port.CategorySalesRow;
import com.serhat.secondhand.dashboard.application.port.FavoriteStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.OfferStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.ReviewStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.SalesStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.StatusCount;
import com.serhat.secondhand.dashboard.dto.ActiveDeliveryDto;
import com.serhat.secondhand.dashboard.dto.BuyerDashboardDto;
import com.serhat.secondhand.dashboard.dto.BuyerOfferStatsDto;
import com.serhat.secondhand.dashboard.dto.PriceDropAlertDto;
import com.serhat.secondhand.dashboard.mapper.DashboardMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** What a buyer spent, the orders still on their way and the favorites a campaign discounts right now. */
@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class BuyerDashboardService {

    private static final int MAX_ACTIVE_DELIVERIES = 5;
    private static final int MAX_PRICE_DROP_ALERTS = 4;

    private final SalesStatisticsPort salesStatisticsPort;
    private final ReviewStatisticsPort reviewStatisticsPort;
    private final FavoriteStatisticsPort favoriteStatisticsPort;
    private final OfferStatisticsPort offerStatisticsPort;
    private final DashboardMapper dashboardMapper;

    @Cacheable(
            value = "dashboard:buyer",
            key = "#buyerId + ':' + (#startDate != null ? #startDate.toLocalDate() : 'null') + ':' + (#endDate != null ? #endDate.toLocalDate() : 'null')",
            unless = "#result == null"
    )
    public BuyerDashboardDto getBuyerDashboard(Long buyerId, LocalDateTime startDate, LocalDateTime endDate) {
        log.info("Computing buyer dashboard: {}", buyerId);
        LocalDateTime previousStart = DashboardPeriods.previousStart(startDate, endDate);

        // One query after the other on the request's connection, for the reason given in SellerDashboardService.
        List<BuyerOrderStatusSummary> orderSummary = salesStatisticsPort.summarizeBuyerOrdersByStatus(buyerId, previousStart, startDate, endDate);
        Map<String, Long> ordersByStatusMap = dashboardMapper.mapStatusCounts(orderSummary.stream()
                .map(row -> new StatusCount(row.status(), row.orderCount()))
                .toList());
        // A status seen only in the previous period is not part of this one.
        ordersByStatusMap.values().removeIf(count -> count == 0);
        long totalOrders = ordersByStatusMap.values().stream().mapToLong(Long::longValue).sum();
        BigDecimal totalSpending = DashboardPeriods.sum(orderSummary, BuyerOrderStatusSummary::currentSpending);
        BigDecimal previousSpending = DashboardPeriods.sum(orderSummary, BuyerOrderStatusSummary::previousSpending);
        List<CategorySalesRow> categorySpending = salesStatisticsPort.summarizeBuyerSpendingByCategory(buyerId, startDate, endDate);

        BigDecimal avgOrderValue = (totalOrders > 0)
                ? totalSpending.divide(BigDecimal.valueOf(totalOrders), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        return BuyerDashboardDto.builder()
                .totalSpending(totalSpending)
                .spendingGrowth(DashboardPeriods.growthPercent(previousSpending, totalSpending))
                .averageOrderValue(avgOrderValue)
                .totalOrders(totalOrders)
                .completedOrders(ordersByStatusMap.getOrDefault("COMPLETED", 0L) + ordersByStatusMap.getOrDefault("DELIVERED", 0L))
                .pendingOrders(ordersByStatusMap.getOrDefault("PENDING", 0L) + ordersByStatusMap.getOrDefault("CONFIRMED", 0L)
                        + ordersByStatusMap.getOrDefault("PROCESSING", 0L) + ordersByStatusMap.getOrDefault("SHIPPED", 0L))
                .cancelledOrders(ordersByStatusMap.getOrDefault("CANCELLED", 0L))
                .refundedOrders(ordersByStatusMap.getOrDefault("REFUNDED", 0L))
                .ordersByStatus(ordersByStatusMap)
                .spendingTrend(salesStatisticsPort.getDailySpendingTrend(buyerId, startDate, endDate).stream()
                        .map(row -> dashboardMapper.toSpendingDataPoint(row.date(), row.spending()))
                        .collect(Collectors.toList()))
                .categorySpending(dashboardMapper.mapCategoryAmounts(categorySpending))
                .categoryOrderCount(dashboardMapper.mapCategoryOrderCounts(categorySpending))
                .totalFavorites(favoriteStatisticsPort.countByUserId(buyerId))
                .reviewsGiven(reviewStatisticsPort.countByReviewerId(buyerId))
                .offerStats(offerStats(buyerId, startDate, endDate))
                .activeDeliveries(activeDeliveries(salesStatisticsPort.findActiveOrdersForBuyer(buyerId)))
                .priceDropAlerts(priceDropAlerts(buyerId))
                .startDate(startDate)
                .endDate(endDate)
                .build();
    }

    private BuyerOfferStatsDto offerStats(Long buyerId, LocalDateTime startDate, LocalDateTime endDate) {
        Map<String, Long> byStatus = dashboardMapper.mapStatusCounts(
                offerStatisticsPort.countOffersByBuyerAndStatusGrouped(buyerId, startDate, endDate));
        return BuyerOfferStatsDto.builder()
                .totalOffersSent(byStatus.values().stream().mapToLong(Long::longValue).sum())
                .pendingOffers(byStatus.getOrDefault("PENDING", 0L))
                .acceptedOffers(byStatus.getOrDefault("ACCEPTED", 0L))
                .rejectedOffers(byStatus.getOrDefault("REJECTED", 0L))
                .build();
    }

    private List<ActiveDeliveryDto> activeDeliveries(List<ActiveDeliveryOrder> orders) {
        if (orders == null || orders.isEmpty()) return List.of();
        return orders.stream()
                .limit(MAX_ACTIVE_DELIVERIES)
                .map(o -> ActiveDeliveryDto.builder()
                        .orderId(o.orderId())
                        .orderNumber(o.orderNumber())
                        .status(o.status())
                        .listingId(o.listingId())
                        .listingTitle(o.listingTitle())
                        .listingImageUrl(o.listingImageUrl())
                        .price(o.totalAmount())
                        .sellerName(o.sellerName())
                        .sellerId(o.sellerId())
                        .orderDate(o.createdAt())
                        .trackingNumber(o.trackingNumber())
                        .carrierName(o.carrierName())
                        .build())
                .collect(Collectors.toList());
    }

    /** Favorites a campaign discounts right now, at the same campaign price the listing itself shows. */
    private List<PriceDropAlertDto> priceDropAlerts(Long buyerId) {
        return favoriteStatisticsPort.findFavoritesOnCampaign(buyerId).stream()
                .limit(MAX_PRICE_DROP_ALERTS)
                .map(l -> PriceDropAlertDto.builder()
                        .listingId(l.getId())
                        .title(l.getTitle())
                        .imageUrl(l.getImageUrl())
                        .originalPrice(l.getPrice())
                        .currentPrice(l.getCampaignPrice())
                        .discountPercent(discountPercent(l.getPrice(), l.getCampaignPrice()))
                        .campaignName(l.getCampaignName())
                        .build())
                .collect(Collectors.toList());
    }

    private static int discountPercent(BigDecimal original, BigDecimal discounted) {
        return original.subtract(discounted)
                .multiply(BigDecimal.valueOf(100))
                .divide(original, 0, RoundingMode.HALF_UP)
                .intValue();
    }
}
