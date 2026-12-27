package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.dto.*;
import com.serhat.secondhand.admin.mapper.AdminViewMapper;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.core.dto.PageRequests;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.escrow.domain.entity.Escrow;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.payment.entity.Payment;
import com.serhat.secondhand.payment.entity.PaymentStatus;
import com.serhat.secondhand.shipping.entity.Shipping;
import com.serhat.secondhand.support.entity.SupportRequest;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import com.serhat.secondhand.core.util.SearchText;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/** Read-only operator view of orders, their lines, escrows, payment records and help requests. Never mutates balances. */
@Service
@RequiredArgsConstructor
public class AdminOrderService {

    private final AdminSupportService adminSupportService;

    @PersistenceContext
    private EntityManager entityManager;

    public record OrderFilter(String orderNumber, OrderStatus status, PaymentStatus paymentStatus,
                              Long buyerId, Long sellerId) {
    }

    @Transactional(readOnly = true)
    public Page<AdminOrderSummaryDto> listOrders(OrderFilter filter, int page, int size) {
        Pageable pageable = PageRequests.of(page, size);
        AdminPageQuery query = new AdminPageQuery();

        String q = SearchText.fold(filter.orderNumber());
        if (q != null) {
            // Order no, buyer email or name, a seller's name, or an item title (Turkish letters folded).
            String like = " LIKE :q" + SearchText.ESCAPE;
            query.and("(LOWER(o.orderNumber)" + like + " OR LOWER(b.email)" + like
                    + " OR " + SearchText.fullNameSql("b") + like
                    + " OR EXISTS (SELECT 1 FROM OrderItem qi WHERE qi.order = o AND ("
                    + SearchText.foldSql("qi.listing.title") + like + " OR " + SearchText.fullNameSql("qi.seller") + like
                    + " OR LOWER(qi.seller.email)" + like + ")))");
            query.param("q", SearchText.containsPattern(q));
        }
        query.andEquals("o.status", "status", filter.status());
        query.andEquals("o.paymentStatus", "paymentStatus", filter.paymentStatus());
        query.andEquals("o.user.id", "buyerId", filter.buyerId());
        if (filter.sellerId() != null) {
            query.and("EXISTS (SELECT 1 FROM OrderItem oi WHERE oi.order = o AND oi.seller.id = :sellerId)");
            query.param("sellerId", filter.sellerId());
        }

        return query.fetch(entityManager, Order.class,
                "SELECT o FROM Order o LEFT JOIN FETCH o.user b", "SELECT COUNT(o) FROM Order o LEFT JOIN o.user b",
                "ORDER BY o.createdAt DESC", pageable, orders -> {
                    Map<Long, Long> itemCounts = itemCounts(orders.stream().map(Order::getId).toList());
                    return orders.stream()
                            .map(o -> AdminViewMapper.toOrderSummary(o, itemCounts.getOrDefault(o.getId(), 0L)))
                            .toList();
                });
    }

    @Transactional(readOnly = true)
    public AdminOrderDetailDto getOrderDetail(String orderNumber) {
        List<Order> orders = entityManager.createQuery(
                        "SELECT DISTINCT o FROM Order o LEFT JOIN FETCH o.user LEFT JOIN FETCH o.shippingAddress "
                                + "LEFT JOIN FETCH o.shipping WHERE o.orderNumber = :orderNumber",
                        Order.class)
                .setParameter("orderNumber", orderNumber)
                .getResultList();
        if (orders.isEmpty()) {
            throw new BusinessException(AdminErrorCodes.ADMIN_ORDER_NOT_FOUND);
        }
        Order order = orders.get(0);

        List<OrderItem> items = entityManager.createQuery(
                        "SELECT oi FROM OrderItem oi LEFT JOIN FETCH oi.listing LEFT JOIN FETCH oi.seller "
                                + "WHERE oi.order.id = :orderId ORDER BY oi.id ASC",
                        OrderItem.class)
                .setParameter("orderId", order.getId())
                .getResultList();

        List<Escrow> escrows = entityManager.createQuery(
                        "SELECT e FROM Escrow e LEFT JOIN FETCH e.seller LEFT JOIN FETCH e.orderItem "
                                + "WHERE e.order.id = :orderId ORDER BY e.id ASC",
                        Escrow.class)
                .setParameter("orderId", order.getId())
                .getResultList();

        List<Payment> payments = entityManager.createQuery(
                        "SELECT p FROM Payment p LEFT JOIN FETCH p.fromUser LEFT JOIN FETCH p.toUser "
                                + "WHERE p.orderId = :externalId ORDER BY p.processedAt ASC",
                        Payment.class)
                .setParameter("externalId", order.getExternalId())
                .getResultList();

        List<SupportRequest> supportRequests = entityManager.createQuery(
                        "SELECT r FROM SupportRequest r LEFT JOIN FETCH r.user LEFT JOIN FETCH r.order "
                                + "WHERE r.order.id = :orderId ORDER BY r.createdAt DESC",
                        SupportRequest.class)
                .setParameter("orderId", order.getId())
                .getResultList();

        Shipping shipping = order.getShipping();
        AdminShippingDto shippingDto = shipping == null ? null : new AdminShippingDto(
                shipping.getStatus(),
                shipping.getProviderName(),
                shipping.getTrackingNumber(),
                shipping.getTrackingUrl(),
                shipping.getInTransitAt(),
                shipping.getDeliveredAt(),
                shipping.getEstimatedDeliveryDate());

        AdminOrderPricingDto pricing = new AdminOrderPricingDto(
                order.getSubtotal(),
                order.getCampaignDiscount(),
                order.getCouponCode(),
                order.getCouponDiscount(),
                order.getDiscountTotal(),
                order.getShippingFee(),
                order.getSellerShippingCharge(),
                order.isShippingFeeRefunded(),
                order.getTotalAmount());

        return new AdminOrderDetailDto(
                AdminViewMapper.toOrderSummary(order, items.size()),
                pricing,
                order.getPaymentReference(),
                order.getPaymentProviderName(),
                order.getShippingAddress() != null ? order.getShippingAddress().getCity() : null,
                order.getMeetupLocation(),
                order.getCompletedAt(),
                shippingDto,
                items.stream().map(AdminOrderService::toItemDto).toList(),
                escrows.stream().map(AdminOrderService::toEscrowDto).toList(),
                payments.stream().map(AdminViewMapper::toPaymentRef).toList(),
                adminSupportService.toSummaries(supportRequests)
        );
    }

    private Map<Long, Long> itemCounts(Collection<Long> orderIds) {
        if (orderIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, Long> counts = new HashMap<>();
        entityManager.createQuery(
                        "SELECT oi.order.id AS orderId, COUNT(oi) AS itemCount FROM OrderItem oi WHERE oi.order.id IN :ids GROUP BY oi.order.id",
                        Tuple.class)
                .setParameter("ids", orderIds)
                .getResultList()
                .forEach(row -> counts.put(row.get("orderId", Long.class), row.get("itemCount", Long.class)));
        return counts;
    }

    private static AdminOrderItemDto toItemDto(OrderItem item) {
        var listing = item.getListing();
        var seller = item.getSeller();
        return new AdminOrderItemDto(
                item.getId(),
                listing != null ? listing.getId() : null,
                listing != null ? listing.getListingNo() : null,
                listing != null ? listing.getTitle() : null,
                item.getListingType(),
                listing != null ? listing.getStatus() : null,
                seller != null ? seller.getId() : null,
                seller != null ? seller.getEmail() : null,
                item.getQuantity(),
                item.getUnitPrice(),
                item.getTotalPrice(),
                item.getCampaignName(),
                item.getCampaignDiscount(),
                item.getCouponDiscount());
    }

    private static AdminEscrowItemDto toEscrowDto(Escrow e) {
        return new AdminEscrowItemDto(
                e.getId(),
                e.getOrderItem() != null ? e.getOrderItem().getId() : null,
                e.getListingTitle(),
                e.getListingNo(),
                e.getSeller() != null ? e.getSeller().getId() : null,
                e.getSeller() != null ? e.getSeller().getEmail() : null,
                e.getAmount(),
                e.getCommissionAmount(),
                e.getPlatformSubsidy(),
                e.getShippingDeduction(),
                e.getStatus(),
                e.getBlockedAt(),
                e.getReleasedAt(),
                e.getRefundedAt());
    }
}
