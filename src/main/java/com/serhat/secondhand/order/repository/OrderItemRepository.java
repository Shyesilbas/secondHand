package com.serhat.secondhand.order.repository;

import com.serhat.secondhand.listing.domain.entity.enums.base.Currency;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.order.repository.projection.CategorySalesProjection;
import com.serhat.secondhand.order.repository.projection.DailyRevenueProjection;
import com.serhat.secondhand.order.repository.projection.DailySpendingProjection;
import com.serhat.secondhand.order.repository.projection.OrderStatusCount;
import com.serhat.secondhand.order.repository.projection.SellerSalesCount;
import com.serhat.secondhand.order.repository.projection.TopListingRevenueRow;
import com.serhat.secondhand.payment.entity.PaymentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    /**
     * Listing IDs ranked by units sold on paid orders that were not cancelled or refunded,
     * limited to listings currently in {@code listingStatus}. Ties break on listing id so the order is stable.
     */
    @Query("""
            SELECT oi.listing.id FROM OrderItem oi
            WHERE oi.order.paymentStatus = :completed
              AND oi.order.status NOT IN :excludedStatuses
              AND oi.listing.status = :listingStatus
            GROUP BY oi.listing.id
            ORDER BY SUM(oi.quantity) DESC, oi.listing.id ASC
            """)
    List<UUID> findTopSellingListingIds(@Param("completed") PaymentStatus completed,
                                        @Param("excludedStatuses") Collection<OrderStatus> excludedStatuses,
                                        @Param("listingStatus") ListingStatus listingStatus,
                                        Pageable pageable);

    @Query("""
            SELECT COUNT(oi) FROM OrderItem oi
            WHERE oi.seller.id = :sellerId
              AND oi.order.paymentStatus = :completed
              AND oi.order.status <> :cancelled
              AND oi.order.status <> :refunded
              AND oi.order.createdAt >= :startDate
              AND oi.order.createdAt <= :endDate
              AND oi.unitPrice >= :minUnitPrice
              AND oi.currency = :currency
            """)
    long countGreatSellerEligibleSales(
            @Param("sellerId") Long sellerId,
            @Param("completed") PaymentStatus completed,
            @Param("cancelled") OrderStatus cancelled,
            @Param("refunded") OrderStatus refunded,
            @Param("startDate") LocalDateTime startDate,
            @Param("endDate") LocalDateTime endDate,
            @Param("minUnitPrice") BigDecimal minUnitPrice,
            @Param("currency") Currency currency);

    /** İlan yanıtında Great Seller rozeti: aynı kurallarla toplu satış sayısı. */
    @Query("""
            SELECT new com.serhat.secondhand.order.repository.projection.SellerSalesCount(oi.seller.id, COUNT(oi))
            FROM OrderItem oi
            WHERE oi.seller.id IN :sellerIds
              AND oi.order.paymentStatus = :completed
              AND oi.order.status <> :cancelled
              AND oi.order.status <> :refunded
              AND oi.order.createdAt >= :startDate
              AND oi.order.createdAt <= :endDate
              AND oi.unitPrice >= :minUnitPrice
              AND oi.currency = :currency
            GROUP BY oi.seller.id
            """)
    List<SellerSalesCount> countGreatSellerEligibleSalesBySellerIds(
            @Param("sellerIds") Collection<Long> sellerIds,
            @Param("completed") PaymentStatus completed,
            @Param("cancelled") OrderStatus cancelled,
            @Param("refunded") OrderStatus refunded,
            @Param("startDate") LocalDateTime startDate,
            @Param("endDate") LocalDateTime endDate,
            @Param("minUnitPrice") BigDecimal minUnitPrice,
            @Param("currency") Currency currency);

    /** Aynı filtreler {@link #countGreatSellerEligibleSales} ile; liste için tek GROUP BY (N kez COUNT çalıştırmamak). */
    @Query("""
            SELECT new com.serhat.secondhand.order.repository.projection.SellerSalesCount(oi.seller.id, COUNT(oi))
            FROM OrderItem oi
            WHERE oi.order.paymentStatus = :completed
              AND oi.order.status <> :cancelled
              AND oi.order.status <> :refunded
              AND oi.order.createdAt >= :startDate
              AND oi.order.createdAt <= :endDate
              AND oi.unitPrice >= :minUnitPrice
              AND oi.currency = :currency
            GROUP BY oi.seller.id
            HAVING COUNT(oi) >= :minSales
            ORDER BY COUNT(oi) DESC
            """)
    List<SellerSalesCount> findSellerIdsWithGreatSellerEligibleSalesVolume(
            @Param("completed") PaymentStatus completed,
            @Param("cancelled") OrderStatus cancelled,
            @Param("refunded") OrderStatus refunded,
            @Param("startDate") LocalDateTime startDate,
            @Param("endDate") LocalDateTime endDate,
            @Param("minUnitPrice") BigDecimal minUnitPrice,
            @Param("currency") Currency currency,
            @Param("minSales") long minSales,
            Pageable pageable);


    // Seller dashboard. A sale counts as revenue when its order is paid and neither cancelled nor refunded.

    /**
     * Rows of (day, revenue in the period, revenue in the previous period). The period sums are null on days
     * without a sale in that period; an order placed exactly at {@code startDate} counts in both.
     */
    @Query(value = """
            SELECT CAST(o.created_at AS DATE) AS orderDate,
                   SUM(oi.total_price) FILTER (WHERE o.created_at BETWEEN :startDate AND :endDate) AS currentRevenue,
                   SUM(oi.total_price) FILTER (WHERE o.created_at BETWEEN :previousStart AND :startDate) AS previousRevenue
            FROM order_items oi
            JOIN orders o ON oi.order_id = o.id
            WHERE oi.seller_id = :sellerId
              AND o.payment_status = 'COMPLETED'
              AND o.status NOT IN ('CANCELLED', 'REFUNDED')
              AND o.created_at BETWEEN :previousStart AND :endDate
            GROUP BY CAST(o.created_at AS DATE)
            ORDER BY CAST(o.created_at AS DATE)
            """, nativeQuery = true)
    List<DailyRevenueProjection> getDailyRevenue(@Param("sellerId") Long sellerId,
                                                 @Param("previousStart") LocalDateTime previousStart,
                                                 @Param("startDate") LocalDateTime startDate,
                                                 @Param("endDate") LocalDateTime endDate);

    /** Rows of (listing type, revenue, orders). Orders count in any state; revenue is null without a sale. */
    @Query("""
            SELECT new com.serhat.secondhand.order.repository.projection.CategorySalesProjection(
                   oi.listingType,
                   SUM(CASE WHEN o.paymentStatus = 'COMPLETED' AND o.status NOT IN ('CANCELLED', 'REFUNDED')
                            THEN oi.totalPrice END),
                   COUNT(DISTINCT o.id))
            FROM OrderItem oi JOIN oi.order o
            WHERE oi.seller.id = :sellerId AND o.createdAt BETWEEN :startDate AND :endDate
            GROUP BY oi.listingType
            """)
    List<CategorySalesProjection> summarizeSellerSalesByCategory(@Param("sellerId") Long sellerId,
                                                                 @Param("startDate") LocalDateTime startDate,
                                                                 @Param("endDate") LocalDateTime endDate);

    @Query("SELECT new com.serhat.secondhand.order.repository.projection.OrderStatusCount(oi.order.status, COUNT(DISTINCT oi.order)) " +
            "FROM OrderItem oi " +
            "WHERE oi.listing.seller.id = :sellerId " +
            "AND oi.order.createdAt BETWEEN :startDate AND :endDate " +
            "GROUP BY oi.order.status")
    List<OrderStatusCount> countDistinctOrdersBySellerAndStatusGrouped(@Param("sellerId") Long sellerId,
                                                                       @Param("startDate") LocalDateTime startDate,
                                                                       @Param("endDate") LocalDateTime endDate);


    // Buyer dashboard

    /** Rows of (listing type, spending, orders). Orders count in any state; spending is null without a paid order. */
    @Query("""
            SELECT new com.serhat.secondhand.order.repository.projection.CategorySalesProjection(
                   l.listingType,
                   SUM(CASE WHEN o.paymentStatus = 'COMPLETED' AND o.status NOT IN ('CANCELLED', 'REFUNDED')
                            THEN oi.totalPrice END),
                   COUNT(DISTINCT o.id))
            FROM OrderItem oi JOIN oi.order o JOIN oi.listing l
            WHERE o.user.id = :buyerId AND o.createdAt BETWEEN :startDate AND :endDate
            GROUP BY l.listingType
            """)
    List<CategorySalesProjection> summarizeBuyerSpendingByCategory(@Param("buyerId") Long buyerId,
                                                                   @Param("startDate") LocalDateTime startDate,
                                                                   @Param("endDate") LocalDateTime endDate);

    @Query(value = "SELECT CAST(o.created_at AS DATE) AS orderDate, SUM(oi.total_price) AS totalSpending " +
            "FROM order_items oi " +
            "JOIN orders o ON oi.order_id = o.id " +
            "WHERE o.user_id = :buyerId " +
            "AND o.payment_status = 'COMPLETED' " +
            "AND o.status != 'CANCELLED' " +
            "AND o.status != 'REFUNDED' " +
            "AND o.created_at BETWEEN :startDate AND :endDate " +
            "GROUP BY CAST(o.created_at AS DATE) " +
            "ORDER BY CAST(o.created_at AS DATE)", nativeQuery = true)
    List<DailySpendingProjection> getDailySpendingTrend(@Param("buyerId") Long buyerId,
                                                        @Param("startDate") LocalDateTime startDate,
                                                        @Param("endDate") LocalDateTime endDate);

    @Query("SELECT new com.serhat.secondhand.order.repository.projection.TopListingRevenueRow(oi.listing.id, SUM(oi.totalPrice), COUNT(DISTINCT oi.order)) " +
            "FROM OrderItem oi " +
            "WHERE oi.seller.id = :sellerId " +
            "AND oi.order.paymentStatus = 'COMPLETED' " +
            "AND oi.order.status != 'CANCELLED' " +
            "AND oi.order.status != 'REFUNDED' " +
            "AND oi.order.createdAt BETWEEN :startDate AND :endDate " +
            "GROUP BY oi.listing.id " +
            "ORDER BY SUM(oi.totalPrice) DESC")
    List<TopListingRevenueRow> findTopListingsByRevenue(@Param("sellerId") Long sellerId,
                                                        @Param("startDate") LocalDateTime startDate,
                                                        @Param("endDate") LocalDateTime endDate);


}