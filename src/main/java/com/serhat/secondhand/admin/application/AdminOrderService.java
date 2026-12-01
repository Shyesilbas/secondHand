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
import jakarta.persistence.TypedQuery;
import com.serhat.secondhand.core.util.SearchText;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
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
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        Map<String, Object> params = new HashMap<>();

        String q = SearchText.fold(filter.orderNumber());
        if (q != null) {
            // Order no, buyer email or name, a seller's name, or an item title (Turkish letters folded).
            String like = " LIKE :q" + SearchText.ESCAPE;
            where.append(" AND (LOWER(o.orderNumber)" + like + " OR LOWER(b.email)" + like
                    + " OR " + SearchText.fullNameSql("b") + like
                    + " OR EXISTS (SELECT 1 FROM OrderItem qi WHERE qi.order = o AND ("
                    + SearchText.foldSql("qi.listing.title") + like + " OR " + SearchText.fullNameSql("qi.seller") + like
                    + " OR LOWER(qi.seller.email)" + like + ")))");
            params.put("q", SearchText.containsPattern(q));
        }
        if (filter.status() != null) {
            where.append(" AND o.status = :status");
            params.put("status", filter.status());
        }
        if (filter.paymentStatus() != null) {
            where.append(" AND o.paymentStatus = :paymentStatus");
            params.put("paymentStatus", filter.paymentStatus());
        }
        if (filter.buyerId() != null) {
            where.append(" AND o.user.id = :buyerId");
            params.put("buyerId", filter.buyerId());
        }
        if (filter.sellerId() != null) {
            where.append(" AND EXISTS (SELECT 1 FROM OrderItem oi WHERE oi.order = o AND oi.seller.id = :sellerId)");
            params.put("sellerId", filter.sellerId());
        }

        TypedQuery<Order> dataQuery = entityManager.createQuery(
                "SELECT o FROM Order o LEFT JOIN FETCH o.user b" + where + " ORDER BY o.createdAt DESC",
                Order.class);
        TypedQuery<Long> countQuery = entityManager.createQuery(
                "SELECT COUNT(o) FROM Order o LEFT JOIN o.user b" + where, Long.class);
        params.forEach((k, v) -> {
            dataQuery.setParameter(k, v);
            countQuery.setParameter(k, v);
        });

        dataQuery.setFirstResult((int) pageable.getOffset());
        dataQuery.setMaxResults(pageable.getPageSize());

        List<Order> orders = dataQuery.getResultList();
        Map<Long, Long> itemCounts = itemCounts(orders.stream().map(Order::getId).toList());
        List<AdminOrderSummaryDto> content = orders.stream()
                .map(o -> AdminViewMapper.toOrderSummary(o, itemCounts.getOrDefault(o.getId(), 0L)))
                .toList();
        return new PageImpl<>(content, pageable, countQuery.getSingleResult());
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
                        "SELECT oi.order.id, COUNT(oi) FROM OrderItem oi WHERE oi.order.id IN :ids GROUP BY oi.order.id",
                        Object[].class)
                .setParameter("ids", orderIds)
                .getResultList()
                .forEach(row -> counts.put((Long) row[0], (Long) row[1]));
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
