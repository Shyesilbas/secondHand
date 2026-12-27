package com.serhat.secondhand.dashboard.application.adapter;

import com.serhat.secondhand.dashboard.application.port.ActiveDeliveryOrder;
import com.serhat.secondhand.dashboard.application.port.BuyerOrderStatusSummary;
import com.serhat.secondhand.dashboard.application.port.CategorySalesRow;
import com.serhat.secondhand.dashboard.application.port.DailyRevenueRow;
import com.serhat.secondhand.dashboard.application.port.DailySpendingRow;
import com.serhat.secondhand.dashboard.application.port.SalesStatisticsPort;
import com.serhat.secondhand.dashboard.application.port.StatusCount;
import com.serhat.secondhand.dashboard.application.port.TopListingRow;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.order.repository.OrderItemRepository;
import com.serhat.secondhand.order.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Component
@RequiredArgsConstructor
public class SalesStatisticsAdapter implements SalesStatisticsPort {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;

    @Override
    public List<DailyRevenueRow> getDailyRevenue(Long sellerId, LocalDateTime previousStart, LocalDateTime startDate, LocalDateTime endDate) {
        return orderItemRepository.getDailyRevenue(sellerId, previousStart, startDate, endDate).stream()
                .map(row -> new DailyRevenueRow(row.getOrderDate(), row.getCurrentRevenue(), row.getPreviousRevenue()))
                .toList();
    }

    @Override
    public List<StatusCount> countDistinctOrdersBySellerAndStatusGrouped(Long sellerId, LocalDateTime startDate, LocalDateTime endDate) {
        return orderItemRepository.countDistinctOrdersBySellerAndStatusGrouped(sellerId, startDate, endDate).stream()
                .map(row -> new StatusCount(row.status().name(), row.count()))
                .toList();
    }

    @Override
    public List<CategorySalesRow> summarizeSellerSalesByCategory(Long sellerId, LocalDateTime startDate, LocalDateTime endDate) {
        return orderItemRepository.summarizeSellerSalesByCategory(sellerId, startDate, endDate).stream()
                .map(row -> new CategorySalesRow(row.listingType().name(), row.amount(), row.orderCount()))
                .toList();
    }

    @Override
    public List<TopListingRow> findTopListingsByRevenue(Long sellerId, LocalDateTime startDate, LocalDateTime endDate) {
        return orderItemRepository.findTopListingsByRevenue(sellerId, startDate, endDate).stream()
                .map(row -> new TopListingRow(row.listingId(), row.revenue(), row.orderCount()))
                .toList();
    }

    @Override
    public List<BuyerOrderStatusSummary> summarizeBuyerOrdersByStatus(Long buyerId, LocalDateTime previousStart, LocalDateTime startDate, LocalDateTime endDate) {
        return orderRepository.summarizeBuyerOrdersByStatus(buyerId, previousStart, startDate, endDate).stream()
                .map(row -> new BuyerOrderStatusSummary(
                        row.status().name(),
                        row.currentCount(),
                        row.currentAmount(),
                        row.previousAmount()))
                .toList();
    }

    @Override
    public List<DailySpendingRow> getDailySpendingTrend(Long buyerId, LocalDateTime startDate, LocalDateTime endDate) {
        return orderItemRepository.getDailySpendingTrend(buyerId, startDate, endDate).stream()
                .map(row -> new DailySpendingRow(row.getOrderDate(), row.getTotalSpending()))
                .toList();
    }

    @Override
    public List<CategorySalesRow> summarizeBuyerSpendingByCategory(Long buyerId, LocalDateTime startDate, LocalDateTime endDate) {
        return orderItemRepository.summarizeBuyerSpendingByCategory(buyerId, startDate, endDate).stream()
                .map(row -> new CategorySalesRow(row.listingType().name(), row.amount(), row.orderCount()))
                .toList();
    }

    @Override
    public List<ActiveDeliveryOrder> findActiveOrdersForBuyer(Long buyerId) {
        List<Order> orders = orderRepository.findActiveOrdersForBuyer(buyerId, List.of(
                OrderStatus.PENDING,
                OrderStatus.CONFIRMED,
                OrderStatus.PROCESSING,
                OrderStatus.SHIPPED
        ));
        List<ActiveDeliveryOrder> result = new ArrayList<>();
        for (Order o : orders) {
            if (o.getOrderItems() == null || o.getOrderItems().isEmpty()) {
                continue;
            }
            var item = o.getOrderItems().get(0);
            result.add(new ActiveDeliveryOrder(
                    o.getId(),
                    o.getOrderNumber(),
                    o.getStatus() != null ? o.getStatus().name() : "PROCESSING",
                    item.getListing() != null ? item.getListing().getId() : null,
                    item.getListing() != null ? item.getListing().getTitle() : "Ürün",
                    item.getListing() != null ? item.getListing().getImageUrl() : null,
                    o.getTotalAmount(),
                    item.getSeller() != null ? item.getSeller().getId() : null,
                    item.getSeller() != null ? item.getSeller().getName() + " " + item.getSeller().getSurname() : "Satıcı",
                    o.getCreatedAt(),
                    o.getShipping() != null ? o.getShipping().getTrackingNumber() : null,
                    o.getShipping() != null ? o.getShipping().getProviderName() : null
            ));
        }
        return result;
    }
}
