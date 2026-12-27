package com.serhat.secondhand.order.mapper;

import com.serhat.secondhand.inventory.application.InventoryService;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.mapper.ListingMapper;
import com.serhat.secondhand.order.dto.OrderDto;
import com.serhat.secondhand.order.dto.OrderItemDto;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.shipping.mapper.ShippingMapper;
import com.serhat.secondhand.user.domain.mapper.AddressMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class OrderMapper {

    private final ListingMapper listingMapper;
    private final AddressMapper addressMapper;
    private final ShippingMapper shippingMapper;
    private final InventoryService inventoryService;

    /**
     * Maps an Order to OrderDto with cancellation/refund details.
     * {@code stock} holds the available quantity of every listing in the order (list callers read it once per page).
     */
    public OrderDto toDto(Order order,
                         Map<UUID, Integer> stock,
                         Map<Long, Integer> cancelledByItemId, 
                         Map<Long, Integer> refundedByItemId,
                         Map<Long, String> cancelReasons,
                         Map<Long, String> cancelReasonTexts,
                         Map<Long, String> refundReasons,
                         Map<Long, String> refundReasonTexts) {
        if (order == null) {
            return null;
        }

        String sellerPhone = null;
        String sellerFullName = null;
        if (order.getOrderItems() != null && !order.getOrderItems().isEmpty()) {
            OrderItem firstItem = order.getOrderItems().get(0);
            if (firstItem.getSeller() != null) {
                sellerPhone = firstItem.getSeller().getPhoneNumber();
                sellerFullName = firstItem.getSeller().getName() + " " + firstItem.getSeller().getSurname();
            }
        }

        return OrderDto.builder()
                .id(order.getId())
                .orderNumber(order.getOrderNumber())
                .name(order.getName())
                .userId(order.getUser().getId())
                .buyerName(order.getUser().getName())
                .buyerSurname(order.getUser().getSurname())
                .buyerEmail(order.getUser().getEmail())
                .status(order.getStatus())
                .totalAmount(order.getTotalAmount())
                .shippingFee(order.getShippingFee())
                .shippingFeeRefunded(order.isShippingFeeRefunded())
                .sellerShippingCharge(order.getSellerShippingCharge())
                .subtotal(order.getSubtotal())
                .campaignDiscount(order.getCampaignDiscount())
                .couponCode(order.getCouponCode())
                .couponDiscount(order.getCouponDiscount())
                .discountTotal(order.getDiscountTotal())
                .currency(order.getCurrency())
                .shippingAddress(addressMapper.toDto(order.getShippingAddress()))
                .billingAddress(order.getBillingAddress() != null ? addressMapper.toDto(order.getBillingAddress()) : null)
                .notes(order.getNotes())
                .paymentReference(order.getPaymentReference())
                .paymentStatus(order.getPaymentStatus())
                .paymentProviderName(order.getPaymentProviderName())
                .createdAt(order.getCreatedAt())
                .updatedAt(order.getUpdatedAt())
                .orderItems(orderItemsToDtoList(order.getOrderItems(), stock,
                        cancelledByItemId, refundedByItemId, 
                        cancelReasons, cancelReasonTexts, 
                        refundReasons, refundReasonTexts))
                .shipping(shippingMapper.toDto(order.getShipping()))
                .deliveryMethod(order.getDeliveryMethod())
                .meetupLocation(order.getMeetupLocation())
                .verificationAttempts(order.getVerificationAttempts())
                .verificationLockedUntil(order.getVerificationLockedUntil())
                .meetupVerifiedAt(order.getMeetupVerifiedAt())
                .meetupVerificationCode(order.getMeetupVerificationCode())
                .meetupVerificationCodeGeneratedAt(order.getMeetupVerificationCodeGeneratedAt())
                .completedAt(order.getCompletedAt())
                .completedByUserId(order.getCompletedByUser() != null ? order.getCompletedByUser().getId() : null)
                .completedByUserName(order.getCompletedByUser() != null ? (order.getCompletedByUser().getName() != null ? order.getCompletedByUser().getName() + " " + (order.getCompletedByUser().getSurname() != null ? order.getCompletedByUser().getSurname() : "") : order.getCompletedByUser().getEmail()) : null)
                .buyerPhone(order.getUser().getPhoneNumber())
                .sellerPhone(sellerPhone)
                .sellerFullName(sellerFullName)
                .build();
    }

    /** Convenience overload when no cancellation/refund data is needed (e.g. write-path responses). */
    public OrderDto toDto(Order order) {
        if (order == null) {
            return null;
        }
        Map<UUID, Integer> stock = inventoryService.getAvailableQuantities(listingsOf(List.of(order)));
        return toDto(order, stock, Map.of(), Map.of(), Map.of(), Map.of(), Map.of(), Map.of());
    }

    public static List<Listing> listingsOf(Collection<Order> orders) {
        return orders.stream()
                .filter(order -> order.getOrderItems() != null)
                .flatMap(order -> order.getOrderItems().stream())
                .filter(Objects::nonNull)
                .map(OrderItem::getListing)
                .filter(Objects::nonNull)
                .toList();
    }

    private List<OrderItemDto> orderItemsToDtoList(List<OrderItem> orderItems,
                                                    Map<UUID, Integer> stock,
                                                    Map<Long, Integer> cancelledByItemId,
                                                    Map<Long, Integer> refundedByItemId,
                                                    Map<Long, String> cancelReasons,
                                                    Map<Long, String> cancelReasonTexts,
                                                    Map<Long, String> refundReasons,
                                                    Map<Long, String> refundReasonTexts) {
        if (orderItems == null) {
            return null;
        }
        return orderItems.stream()
                .map(item -> orderItemToDto(item, stock,
                        cancelledByItemId, refundedByItemId, 
                        cancelReasons, cancelReasonTexts, 
                        refundReasons, refundReasonTexts))
                .toList();
    }

    private OrderItemDto orderItemToDto(OrderItem orderItem,
                                         Map<UUID, Integer> stock,
                                         Map<Long, Integer> cancelledByItemId,
                                         Map<Long, Integer> refundedByItemId,
                                         Map<Long, String> cancelReasons,
                                         Map<Long, String> cancelReasonTexts,
                                         Map<Long, String> refundReasons,
                                         Map<Long, String> refundReasonTexts) {
        if (orderItem == null) {
            return null;
        }

        Integer cancelledQuantity = cancelledByItemId.getOrDefault(orderItem.getId(), 0);
        Integer refundedQuantity = refundedByItemId.getOrDefault(orderItem.getId(), 0);

        String sellerName = null;
        String sellerSurname = null;
        if (orderItem.getSeller() != null) {
            sellerName = orderItem.getSeller().getName();
            sellerSurname = orderItem.getSeller().getSurname();
        }

        return OrderItemDto.builder()
                .id(orderItem.getId())
                .orderId(orderItem.getOrder().getId())
                .listing(listingMapper.toDynamicDto(orderItem.getListing(), stock))
                .sellerName(sellerName)
                .sellerSurname(sellerSurname)
                .quantity(orderItem.getQuantity())
                .unitPrice(orderItem.getUnitPrice())
                .totalPrice(orderItem.getTotalPrice())
                .campaignName(orderItem.getCampaignName())
                .originalUnitPrice(orderItem.getOriginalUnitPrice())
                .campaignDiscount(orderItem.getCampaignDiscount())
                .couponDiscount(orderItem.getCouponDiscount())
                .currency(orderItem.getCurrency())
                .notes(orderItem.getNotes())
                .createdAt(orderItem.getCreatedAt())
                .cancelledQuantity(cancelledQuantity > 0 ? cancelledQuantity : null)
                .refundedQuantity(refundedQuantity > 0 ? refundedQuantity : null)
                .remainingQuantity(remainingQuantity(orderItem.getQuantity(), cancelledQuantity, refundedQuantity))
                .cancelReason(cancelReasons.get(orderItem.getId()))
                .cancelReasonText(cancelReasonTexts.get(orderItem.getId()))
                .refundReason(refundReasons.get(orderItem.getId()))
                .refundReasonText(refundReasonTexts.get(orderItem.getId()))
                .build();
    }

    static int remainingQuantity(Integer quantity, int cancelledQuantity, int refundedQuantity) {
        int ordered = quantity != null ? quantity : 0;
        return Math.max(0, ordered - cancelledQuantity - refundedQuantity);
    }
}
