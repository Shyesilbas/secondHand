package com.serhat.secondhand.order.application;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.order.dto.OrderDto;
import com.serhat.secondhand.order.application.port.OrderEscrowPort;
import com.serhat.secondhand.inventory.application.InventoryService;
import com.serhat.secondhand.order.dto.OrderItemDto;
import com.serhat.secondhand.order.dto.OrderListFilter;
import com.serhat.secondhand.order.dto.OrderStatusCountDto;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.enums.DeliveryMethod;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.order.mapper.OrderMapper;
import com.serhat.secondhand.order.policy.OrderViewPolicy;
import com.serhat.secondhand.order.repository.OrderItemCancelRepository;
import com.serhat.secondhand.order.repository.OrderItemRefundRepository;
import com.serhat.secondhand.order.repository.OrderRepository;
import com.serhat.secondhand.order.util.OrderErrorCodes;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;
import com.serhat.secondhand.order.entity.OrderItemCancel;
import com.serhat.secondhand.order.entity.OrderItemRefund;
import java.util.HashMap;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class OrderQueryService {

    private final OrderRepository orderRepository;
    private final OrderMapper orderMapper;
    private final OrderEscrowPort orderEscrowPort;
    private final UserService userService;
    private final OrderValidationService orderValidationService;
    private final OrderItemCancelRepository orderItemCancelRepository;
    private final OrderItemRefundRepository orderItemRefundRepository;
    private final OrderViewPolicy orderViewPolicy;
    private final InventoryService inventoryService;
    private final CompletedOrderCache completedOrderCache;

    public Result<Page<OrderDto>> getUserOrders(Long userId, OrderListFilter filter, Pageable pageable) {
        Pageable finalPageable = ensureSort(pageable);
        Page<Order> orders = orderRepository.findByUserIdAndDeliveryMethod(
                userId, filter.deliveryMethod(), filter.statusesOrAll(), filter.searchPattern(), finalPageable);
        
        List<Order> orderList = orders.getContent();
        if (orderList.isEmpty()) {
            return Result.success(orders.map(orderMapper::toDto));
        }

        MetadataContext metadata = fetchBulkMetadata(orderList);

        return Result.success(orders.map(order -> applyBuyerView(orderMapper.toDto(order, metadata.stock(),
                metadata.cancelled(), metadata.refunded(),
                metadata.cancelReasons(), metadata.cancelReasonTexts(),
                metadata.refundReasons(), metadata.refundReasonTexts()), order)));
    }

    public Result<OrderDto> getOrderById(Long orderId, Long userId) {
        Result<Order> orderResult = orderValidationService.validateOwnership(orderId, userId);
        if (orderResult.isError()) return orderResult.propagateError();
        Order order = orderResult.getData();

        // Tamamlanmış siparişler cache'den döner (statüsü artık değişmez)
        // The view fields are applied after the cache so they never depend on a cached copy.
        if (TERMINAL_STATUSES.contains(order.getStatus())) {
            OrderDto cached = completedOrderCache.getOrCompute(orderId, () -> mapOrderWithMetadata(order));
            return Result.success(applyBuyerView(cached, order));
        }

        return Result.success(applyBuyerView(mapOrderWithMetadata(order), order));
    }

    private OrderDto mapOrderWithMetadata(Order order) {
        MetadataContext metadata = fetchMetadata(order);
        return orderMapper.toDto(order, metadata.stock(),
                metadata.cancelled(), metadata.refunded(),
                metadata.cancelReasons(), metadata.cancelReasonTexts(),
                metadata.refundReasons(), metadata.refundReasonTexts());
    }

    private static final Set<OrderStatus> TERMINAL_STATUSES = EnumSet.of(
            OrderStatus.COMPLETED,
            OrderStatus.CANCELLED,
            OrderStatus.REFUNDED
    );

    public Result<OrderDto> getSellerOrderById(Long orderId, Long sellerId) {
        return orderRepository.findByIdForSeller(orderId, sellerId)
                .map(order -> {
                    MetadataContext metadata = fetchMetadata(order);
                    OrderDto orderDto = buildSellerOrderDto(order, sellerId, metadata);
                    applySellerEarnings(orderDto, orderEscrowPort.sellerEarningsByOrderIds(List.of(order.getId()), sellerId)
                            .get(order.getId()));
                    return orderDto;
                })
                .map(Result::success)
                .orElseGet(() -> Result.error(OrderErrorCodes.ORDER_NOT_BELONG_TO_USER));
    }

    public Result<Page<OrderDto>> getSellerOrders(Long sellerId, OrderListFilter filter, Pageable pageable) {
        var userResult = userService.findById(sellerId);
        if (userResult.isError()) return userResult.propagateError();

        Pageable finalPageable = ensureSort(pageable);
        Page<Order> orders = orderRepository.findOrdersBySellerIdAndDeliveryMethod(
                sellerId, filter.deliveryMethod(), filter.statusesOrAll(), filter.searchPattern(), finalPageable);
        
        List<Order> orderList = orders.getContent();
        if (orderList.isEmpty()) {
            return Result.success(orders.map(orderMapper::toDto));
        }

        List<Long> orderIds = orderList.stream().map(Order::getId).toList();
        Map<Long, BigDecimal> escrowAmounts = orderEscrowPort.sumPendingAmountsByOrderIds(orderIds, sellerId);
        Map<Long, OrderEscrowPort.SellerOrderEarnings> sellerEarnings = orderEscrowPort.sellerEarningsByOrderIds(orderIds, sellerId);
        
        MetadataContext metadata = fetchBulkMetadata(orderList);

        return Result.success(orders.map(order -> {
            OrderDto orderDto = buildSellerOrderDto(order, sellerId, metadata);
            orderDto.setEscrowAmount(escrowAmounts.getOrDefault(order.getId(), BigDecimal.ZERO));
            applySellerEarnings(orderDto, sellerEarnings.get(order.getId()));
            return orderDto;
        }));
    }

    private static void applySellerEarnings(OrderDto orderDto, OrderEscrowPort.SellerOrderEarnings earnings) {
        orderDto.setSellerTotal(earnings != null ? earnings.payout() : BigDecimal.ZERO);
        orderDto.setSellerGross(earnings != null ? earnings.gross() : BigDecimal.ZERO);
        orderDto.setSellerCommission(earnings != null ? earnings.commission() : BigDecimal.ZERO);
        orderDto.setSellerShippingDeduction(earnings != null ? earnings.shippingDeduction() : BigDecimal.ZERO);
    }

    private record MetadataContext(
            Map<UUID, Integer> stock,
            Map<Long, Integer> cancelled, 
            Map<Long, Integer> refunded,
            Map<Long, String> cancelReasons,
            Map<Long, String> cancelReasonTexts,
            Map<Long, String> refundReasons,
            Map<Long, String> refundReasonTexts) {}

    private MetadataContext fetchMetadata(Order order) {
        return fetchBulkMetadata(List.of(order));
    }

    private MetadataContext fetchBulkMetadata(List<Order> orders) {
        Map<UUID, Integer> stock = inventoryService.getAvailableQuantities(OrderMapper.listingsOf(orders));
        Set<Long> itemIds = orders.stream()
                .flatMap(o -> o.getOrderItems().stream())
                .map(OrderItem::getId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        if (itemIds.isEmpty()) {
            return new MetadataContext(stock, Map.of(), Map.of(), Map.of(), Map.of(), Map.of(), Map.of());
        }

        var cancels = orderItemCancelRepository.findAllByOrderItemIdIn(itemIds);
        var refunds = orderItemRefundRepository.findAllByOrderItemIdIn(itemIds);

        Map<Long, Integer> cancelled = cancels.stream()
                .collect(Collectors.groupingBy(c -> c.getOrderItem().getId(), 
                        Collectors.summingInt(OrderItemCancel::getCancelledQuantity)));

        Map<Long, Integer> refunded = refunds.stream()
                .collect(Collectors.groupingBy(r -> r.getOrderItem().getId(), 
                        Collectors.summingInt(OrderItemRefund::getRefundedQuantity)));

        // Get latest reasons
        Map<Long, String> cancelReasons = cancels.stream()
                .collect(Collectors.toMap(c -> c.getOrderItem().getId(), c -> c.getReason().name(), (a, b) -> b));

        Map<Long, String> cancelReasonTexts = cancels.stream()
                .filter(c -> c.getReasonText() != null)
                .collect(Collectors.toMap(c -> c.getOrderItem().getId(), OrderItemCancel::getReasonText, (a, b) -> b));

        Map<Long, String> refundReasons = refunds.stream()
                .collect(Collectors.toMap(r -> r.getOrderItem().getId(), r -> r.getReason().name(), (a, b) -> b));

        Map<Long, String> refundReasonTexts = refunds.stream()
                .filter(r -> r.getReasonText() != null)
                .collect(Collectors.toMap(r -> r.getOrderItem().getId(), OrderItemRefund::getReasonText, (a, b) -> b));

        return new MetadataContext(stock, cancelled, refunded, cancelReasons, cancelReasonTexts, refundReasons, refundReasonTexts);
    }

    private OrderDto buildSellerOrderDto(Order order, Long sellerId, MetadataContext metadata) {
        OrderDto orderDto = orderMapper.toDto(order, metadata.stock(),
                metadata.cancelled(), metadata.refunded(),
                metadata.cancelReasons(), metadata.cancelReasonTexts(),
                metadata.refundReasons(), metadata.refundReasonTexts());
        if (orderDto.getOrderItems() != null) {
            List<OrderItemDto> sellerOrderItems = orderDto.getOrderItems().stream()
                    .filter(item -> item.getListing() != null &&
                            item.getListing().getSellerId() != null &&
                            item.getListing().getSellerId().equals(sellerId))
                    .toList();
            orderDto.setOrderItems(sellerOrderItems);
        }
        orderDto.setEscrowAmount(null);
        orderDto.setMeetupVerificationCode(null); // kod yalnızca alıcıya görünür
        // Order-level money covers every seller in the order; a seller reads only sellerTotal.
        orderDto.setTotalAmount(null);
        orderDto.setSubtotal(null);
        orderDto.setCampaignDiscount(null);
        orderDto.setCouponCode(null);
        orderDto.setCouponDiscount(null);
        orderDto.setDiscountTotal(null);
        orderDto.setShippingFee(null);
        orderDto.setShippingFeeRefunded(false);
        orderDto.setSellerShippingCharge(null);
        applyView(orderDto, orderViewPolicy.sellerView(order, sellerId));
        return orderDto;
    }

    private OrderDto applyBuyerView(OrderDto orderDto, Order order) {
        if (orderDto == null) return null;
        orderDto.setSellerShippingCharge(null);
        applyView(orderDto, orderViewPolicy.buyerView(order));
        return orderDto;
    }

    private static void applyView(OrderDto orderDto, OrderViewPolicy.View view) {
        orderDto.setAllowedActions(view.allowedActions());
        orderDto.setRefundDeadline(view.refundDeadline());
        orderDto.setShipDeadline(view.shipDeadline());
        orderDto.setAutoCompleteAt(view.autoCompleteAt());
        orderDto.setMeetupCodeExpiresAt(view.meetupCodeExpiresAt());
    }

    public Map<String, Object> getPendingCompletionStatus(Long userId) {
        long count = orderRepository.countByUserIdAndStatus(userId, OrderStatus.DELIVERED);

        Map<String, Object> result = new HashMap<>();
        result.put("hasPendingOrders", count > 0);
        result.put("pendingCount", count);
        return result;
    }



    public Result<List<OrderStatusCountDto>> getUserOrderStatusCounts(Long userId, DeliveryMethod deliveryMethod) {
        return Result.success(orderRepository.countUserOrdersByStatus(userId, deliveryMethod));
    }

    public Result<List<OrderStatusCountDto>> getSellerOrderStatusCounts(Long sellerId, DeliveryMethod deliveryMethod) {
        return Result.success(orderRepository.countSellerOrdersByStatus(sellerId, deliveryMethod));
    }

    private Pageable ensureSort(Pageable pageable) {
        if (pageable.getSort().isUnsorted()) {
            return PageRequest.of(
                    pageable.getPageNumber(),
                    pageable.getPageSize(),
                    Sort.by(Sort.Direction.DESC, "createdAt")
            );
        }
        return pageable;
    }
}