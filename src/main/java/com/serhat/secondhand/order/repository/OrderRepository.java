package com.serhat.secondhand.order.repository;

import com.serhat.secondhand.order.dto.OrderStatusCountDto;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.enums.DeliveryMethod;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.payment.entity.PaymentStatus;
import com.serhat.secondhand.core.util.SearchText;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import com.serhat.secondhand.user.domain.entity.enums.SanctionSource;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import com.serhat.secondhand.order.repository.projection.BuyerOrderStatusRow;
import java.util.UUID;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {

    @Query("SELECT DISTINCT o FROM Order o LEFT JOIN FETCH o.orderItems oi LEFT JOIN FETCH oi.seller LEFT JOIN FETCH o.user WHERE o.orderNumber = :orderNumber")
    Optional<Order> findByOrderNumberWithItemsAndSellers(@Param("orderNumber") String orderNumber);

    /** Payment records reference orders by {@code externalId}; used to link a payment to its order lines. */
    @Query("SELECT DISTINCT o FROM Order o JOIN FETCH o.user LEFT JOIN FETCH o.orderItems oi LEFT JOIN FETCH oi.listing LEFT JOIN FETCH oi.seller WHERE o.externalId = :externalId")
    Optional<Order> findByExternalIdWithOrderItemsAndSellers(@Param("externalId") UUID externalId);

    long countByUser_IdAndPaymentStatus(Long userId, PaymentStatus paymentStatus);

    long countByUser_IdAndPaymentStatusAndCreatedAtGreaterThanEqual(
            Long userId,
            PaymentStatus paymentStatus,
            LocalDateTime cutoff);
    // Order.shipping is the inverse side of a one-to-one and is always loaded; fetch it in the page query
    // instead of one extra select per order. To-one fetch joins are safe with pagination.
    // `statuses` must never be empty: callers pass every status when no filter is requested (OrderListFilter.statusesOrAll).
    @Query(value = "SELECT DISTINCT o FROM Order o " +
           "LEFT JOIN FETCH o.shipping " +
           "WHERE o.user.id = :userId " +
           "AND (:deliveryMethod IS NULL OR o.deliveryMethod = :deliveryMethod) " +
           "AND o.status IN :statuses " +
           "AND (:search IS NULL OR LOWER(o.orderNumber) LIKE :search ESCAPE '!' OR EXISTS (SELECT 1 FROM OrderItem si WHERE si.order = o AND (" +
           "cast(function('translate', lower(si.listing.title), '" + SearchText.FOLD_FROM_SQL + "', '" + SearchText.FOLD_TO_SQL + "') as String) LIKE :search ESCAPE '!' OR cast(function('translate', lower(concat(concat(coalesce(si.seller.name, ''), ' '), coalesce(si.seller.surname, ''))), '" + SearchText.FOLD_FROM_SQL + "', '" + SearchText.FOLD_TO_SQL + "') as String) LIKE :search ESCAPE '!')))",
           countQuery = "SELECT COUNT(o) FROM Order o " +
           "WHERE o.user.id = :userId " +
           "AND (:deliveryMethod IS NULL OR o.deliveryMethod = :deliveryMethod) " +
           "AND o.status IN :statuses " +
           "AND (:search IS NULL OR LOWER(o.orderNumber) LIKE :search ESCAPE '!' OR EXISTS (SELECT 1 FROM OrderItem si WHERE si.order = o AND (" +
           "cast(function('translate', lower(si.listing.title), '" + SearchText.FOLD_FROM_SQL + "', '" + SearchText.FOLD_TO_SQL + "') as String) LIKE :search ESCAPE '!' OR cast(function('translate', lower(concat(concat(coalesce(si.seller.name, ''), ' '), coalesce(si.seller.surname, ''))), '" + SearchText.FOLD_FROM_SQL + "', '" + SearchText.FOLD_TO_SQL + "') as String) LIKE :search ESCAPE '!')))")
    Page<Order> findByUserIdAndDeliveryMethod(
            @Param("userId") Long userId,
            @Param("deliveryMethod") DeliveryMethod deliveryMethod,
            @Param("statuses") Collection<OrderStatus> statuses,
            @Param("search") String searchPattern,
            Pageable pageable);

    @Query("SELECT new com.serhat.secondhand.order.dto.OrderStatusCountDto(o.status, COUNT(o)) FROM Order o " +
           "WHERE o.user.id = :userId " +
           "AND (:deliveryMethod IS NULL OR o.deliveryMethod = :deliveryMethod) " +
           "GROUP BY o.status")
    List<OrderStatusCountDto> countUserOrdersByStatus(
            @Param("userId") Long userId,
            @Param("deliveryMethod") DeliveryMethod deliveryMethod);


    long countByUserIdAndStatus(Long userId, OrderStatus status);

    @Query("SELECT o FROM Order o LEFT JOIN FETCH o.orderItems WHERE o.id = :id")
    Optional<Order> findByIdWithOrderItems(@Param("id") Long id);

    @Query("SELECT DISTINCT o FROM Order o JOIN FETCH o.user JOIN FETCH o.orderItems oi LEFT JOIN FETCH oi.listing JOIN FETCH oi.seller WHERE o.id = :id")
    Optional<Order> findByIdWithOrderItemsAndSellers(@Param("id") Long id);

    @Query("SELECT DISTINCT o FROM Order o "
            + "JOIN FETCH o.user "
            + "LEFT JOIN FETCH o.shippingAddress "
            + "LEFT JOIN FETCH o.billingAddress "
            + "LEFT JOIN FETCH o.shipping "
            + "LEFT JOIN FETCH o.completedByUser "
            + "JOIN FETCH o.orderItems oi "
            + "LEFT JOIN FETCH oi.listing l "
            + "LEFT JOIN FETCH l.seller "
            + "LEFT JOIN FETCH oi.seller "
            + "WHERE o.id = :id")
    Optional<Order> findByIdWithFullDetails(@Param("id") Long id);


    @Query("SELECT DISTINCT o FROM Order o JOIN FETCH o.orderItems oi JOIN FETCH oi.listing l WHERE o.id = :orderId AND l.seller.id = :sellerId")
    Optional<Order> findByIdForSeller(@Param("orderId") Long orderId, @Param("sellerId") Long sellerId);

    // ── Status scheduler: due-order id queries (coarse DB prefilter, exact check runs per order) ──

    @Query("SELECT o.id FROM Order o WHERE o.status = :status AND COALESCE(o.updatedAt, o.createdAt) <= :cutoff ORDER BY o.id")
    List<Long> findIdsByStatusTouchedBefore(@Param("status") OrderStatus status,
                                            @Param("cutoff") LocalDateTime cutoff, Pageable pageable);

    @Query("SELECT o.id FROM Order o LEFT JOIN o.shipping s WHERE o.status = :status AND COALESCE(s.inTransitAt, o.updatedAt) <= :cutoff ORDER BY o.id")
    List<Long> findIdsByStatusInTransitBefore(@Param("status") OrderStatus status,
                                              @Param("cutoff") LocalDateTime cutoff, Pageable pageable);

    @Query("SELECT o.id FROM Order o JOIN o.shipping s WHERE o.status = :status AND s.deliveredAt <= :cutoff ORDER BY o.id")
    List<Long> findIdsByStatusDeliveredBefore(@Param("status") OrderStatus status,
                                              @Param("cutoff") LocalDateTime cutoff, Pageable pageable);

    @Query("SELECT o.id FROM Order o WHERE o.status = :status AND o.deliveryMethod = :method AND o.meetupVerifiedAt <= :cutoff ORDER BY o.id")
    List<Long> findIdsByStatusMeetupVerifiedBefore(@Param("status") OrderStatus status, @Param("method") DeliveryMethod method,
                                                   @Param("cutoff") LocalDateTime cutoff, Pageable pageable);

    @Query("SELECT o.id FROM Order o WHERE o.status = :status AND o.deliveryMethod = :method AND o.createdAt <= :cutoff ORDER BY o.id")
    List<Long> findIdsByStatusCreatedBefore(@Param("status") OrderStatus status, @Param("method") DeliveryMethod method,
                                            @Param("cutoff") LocalDateTime cutoff, Pageable pageable);

    /**
     * Unshipped cargo orders whose every item is sold by {@code sellerId}. Orders shared with other
     * sellers are left to the ship-deadline scheduler, so another seller's items are never cancelled.
     */
    @Query("SELECT o.id FROM Order o WHERE o.status IN :statuses AND o.deliveryMethod = :method " +
            "AND EXISTS (SELECT 1 FROM OrderItem oi WHERE oi.order = o AND oi.seller.id = :sellerId) " +
            "AND NOT EXISTS (SELECT 1 FROM OrderItem oi2 WHERE oi2.order = o AND oi2.seller.id <> :sellerId) " +
            "ORDER BY o.id")
    List<Long> findIdsOfSellerOnlyOrders(@Param("sellerId") Long sellerId,
                                         @Param("statuses") Collection<OrderStatus> statuses,
                                         @Param("method") DeliveryMethod method,
                                         Pageable pageable);

    /**
     * Fallback reconciliation query for unshipped single-seller cargo orders whose seller is currently banned,
     * covering crashes or transient failures during {@code BannedSellerOrderCancellationListener}. Banned means
     * a blocked account or a running sanction from one of {@code salesSources}; a chat-only admin restriction
     * never cancels sales.
     */
    @Query("SELECT o.id FROM Order o WHERE o.status IN :statuses AND o.deliveryMethod = :method " +
            "AND EXISTS (SELECT 1 FROM OrderItem oi WHERE oi.order = o " +
            "AND (oi.seller.accountStatus = :blockedStatus OR EXISTS (SELECT 1 FROM UserSanction s " +
            "WHERE s.user = oi.seller AND s.status = :activeStatus AND s.source IN :salesSources " +
            "AND s.startsAt <= :now AND (s.endsAt IS NULL OR s.endsAt > :now)))) " +
            "AND NOT EXISTS (SELECT 1 FROM OrderItem oi2 WHERE oi2.order = o " +
            "AND oi2.seller.accountStatus <> :blockedStatus AND NOT EXISTS (SELECT 1 FROM UserSanction s2 " +
            "WHERE s2.user = oi2.seller AND s2.status = :activeStatus AND s2.source IN :salesSources " +
            "AND s2.startsAt <= :now AND (s2.endsAt IS NULL OR s2.endsAt > :now))) " +
            "ORDER BY o.id")
    List<Long> findIdsOfRestrictedSellerOrders(@Param("statuses") Collection<OrderStatus> statuses,
                                               @Param("method") DeliveryMethod method,
                                               @Param("blockedStatus") AccountStatus blockedStatus,
                                               @Param("activeStatus") SanctionStatus activeStatus,
                                               @Param("salesSources") Collection<SanctionSource> salesSources,
                                               @Param("now") LocalDateTime now,
                                               Pageable pageable);

    @Query("SELECT o FROM Order o LEFT JOIN FETCH o.shipping LEFT JOIN FETCH o.user WHERE o.id = :id")
    Optional<Order> findByIdWithShippingAndUser(@Param("id") Long id);


    // Dashboard Queries
    /**
     * Rows of (status, orders in the period, amount in the period, amount in the previous period). Only paid
     * orders that were not cancelled or refunded add to the amounts; an order placed exactly at
     * {@code startDate} counts in both periods.
     */
    @Query("""
            SELECT new com.serhat.secondhand.order.repository.projection.BuyerOrderStatusRow(
                   o.status,
                   SUM(CASE WHEN o.createdAt >= :startDate THEN 1L ELSE 0L END),
                   SUM(CASE WHEN o.createdAt >= :startDate AND o.paymentStatus = 'COMPLETED'
                             AND o.status NOT IN ('CANCELLED', 'REFUNDED') THEN o.totalAmount END),
                   SUM(CASE WHEN o.createdAt <= :startDate AND o.paymentStatus = 'COMPLETED'
                             AND o.status NOT IN ('CANCELLED', 'REFUNDED') THEN o.totalAmount END))
            FROM Order o
            WHERE o.user.id = :userId AND o.createdAt BETWEEN :previousStart AND :endDate
            GROUP BY o.status
            """)
    List<BuyerOrderStatusRow> summarizeBuyerOrdersByStatus(
                                                @Param("userId") Long userId,
                                                @Param("previousStart") LocalDateTime previousStart,
                                                @Param("startDate") LocalDateTime startDate,
                                                @Param("endDate") LocalDateTime endDate);

    @Query(value = "SELECT DISTINCT o FROM Order o " +
           "JOIN o.orderItems oi " +
           "JOIN FETCH o.user u " +
           "LEFT JOIN FETCH o.shipping " +
           "WHERE oi.listing.seller.id = :sellerId " +
           "AND (:deliveryMethod IS NULL OR o.deliveryMethod = :deliveryMethod) " +
           "AND o.status IN :statuses " +
           "AND (:search IS NULL OR LOWER(o.orderNumber) LIKE :search ESCAPE '!' OR cast(function('translate', lower(concat(concat(coalesce(o.user.name, ''), ' '), coalesce(o.user.surname, ''))), '" + SearchText.FOLD_FROM_SQL + "', '" + SearchText.FOLD_TO_SQL + "') as String) LIKE :search ESCAPE '!' " +
           "OR EXISTS (SELECT 1 FROM OrderItem si WHERE si.order = o AND si.listing.seller.id = :sellerId AND cast(function('translate', lower(si.listing.title), '" + SearchText.FOLD_FROM_SQL + "', '" + SearchText.FOLD_TO_SQL + "') as String) LIKE :search ESCAPE '!')) " +
           "ORDER BY o.createdAt DESC",
           countQuery = "SELECT COUNT(DISTINCT o) FROM Order o " +
           "JOIN o.orderItems oi " +
           "WHERE oi.listing.seller.id = :sellerId " +
           "AND (:deliveryMethod IS NULL OR o.deliveryMethod = :deliveryMethod) " +
           "AND o.status IN :statuses " +
           "AND (:search IS NULL OR LOWER(o.orderNumber) LIKE :search ESCAPE '!' OR cast(function('translate', lower(concat(concat(coalesce(o.user.name, ''), ' '), coalesce(o.user.surname, ''))), '" + SearchText.FOLD_FROM_SQL + "', '" + SearchText.FOLD_TO_SQL + "') as String) LIKE :search ESCAPE '!' " +
           "OR EXISTS (SELECT 1 FROM OrderItem si WHERE si.order = o AND si.listing.seller.id = :sellerId AND cast(function('translate', lower(si.listing.title), '" + SearchText.FOLD_FROM_SQL + "', '" + SearchText.FOLD_TO_SQL + "') as String) LIKE :search ESCAPE '!'))")
    Page<Order> findOrdersBySellerIdAndDeliveryMethod(
            @Param("sellerId") Long sellerId,
            @Param("deliveryMethod") DeliveryMethod deliveryMethod,
            @Param("statuses") Collection<OrderStatus> statuses,
            @Param("search") String searchPattern,
            Pageable pageable);

    @Query("SELECT new com.serhat.secondhand.order.dto.OrderStatusCountDto(o.status, COUNT(DISTINCT o)) FROM Order o " +
           "JOIN o.orderItems oi " +
           "WHERE oi.listing.seller.id = :sellerId " +
           "AND (:deliveryMethod IS NULL OR o.deliveryMethod = :deliveryMethod) " +
           "GROUP BY o.status")
    List<OrderStatusCountDto> countSellerOrdersByStatus(
            @Param("sellerId") Long sellerId,
            @Param("deliveryMethod") DeliveryMethod deliveryMethod);

    @Query("SELECT DISTINCT o FROM Order o " +
           "JOIN FETCH o.orderItems oi " +
           "JOIN FETCH oi.listing l " +
           "LEFT JOIN FETCH oi.seller s " +
           "LEFT JOIN FETCH o.shipping " +
           "WHERE o.user.id = :userId " +
           "AND o.status IN :statuses " +
           "ORDER BY o.createdAt DESC")
    List<Order> findActiveOrdersForBuyer(@Param("userId") Long userId, @Param("statuses") List<OrderStatus> statuses);
}