package com.serhat.secondhand.dashboard.application.port;

import java.time.LocalDateTime;
import java.util.List;

public interface SalesStatisticsPort {

    /** Daily revenue in the current and previous period; an amount is null without a sale. */
    List<DailyRevenueRow> getDailyRevenue(Long sellerId, LocalDateTime previousStart, LocalDateTime startDate, LocalDateTime endDate);

    List<StatusCount> countDistinctOrdersBySellerAndStatusGrouped(Long sellerId, LocalDateTime startDate, LocalDateTime endDate);

    /** Per listing type revenue and order count; revenue is null without a sale. */
    List<CategorySalesRow> summarizeSellerSalesByCategory(Long sellerId, LocalDateTime startDate, LocalDateTime endDate);

    /** Every listing sold in the period with its revenue and order count, best first. */
    List<TopListingRow> findTopListingsByRevenue(Long sellerId, LocalDateTime startDate, LocalDateTime endDate);

    /** Per status order count and spending in the current and previous period. */
    List<BuyerOrderStatusSummary> summarizeBuyerOrdersByStatus(Long buyerId, LocalDateTime previousStart, LocalDateTime startDate, LocalDateTime endDate);

    List<DailySpendingRow> getDailySpendingTrend(Long buyerId, LocalDateTime startDate, LocalDateTime endDate);

    /** Per listing type spending and order count; spending is null without a paid order. */
    List<CategorySalesRow> summarizeBuyerSpendingByCategory(Long buyerId, LocalDateTime startDate, LocalDateTime endDate);

    List<ActiveDeliveryOrder> findActiveOrdersForBuyer(Long buyerId);
}
