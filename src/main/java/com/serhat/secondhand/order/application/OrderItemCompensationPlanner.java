package com.serhat.secondhand.order.application;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.order.dto.OrderCancelRequest;
import com.serhat.secondhand.order.dto.OrderRefundRequest;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.order.entity.OrderItemCancel;
import com.serhat.secondhand.order.entity.OrderItemRefund;
import com.serhat.secondhand.order.repository.OrderItemCancelRepository;
import com.serhat.secondhand.order.repository.OrderItemRefundRepository;
import com.serhat.secondhand.order.repository.projection.OrderItemQuantitySum;
import com.serhat.secondhand.order.repository.OrderItemRepository;
import com.serhat.secondhand.order.util.OrderAmountAllocator;
import com.serhat.secondhand.order.util.OrderErrorCodes;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class OrderItemCompensationPlanner {

    private final OrderItemRepository orderItemRepository;
    private final OrderItemCancelRepository orderItemCancelRepository;
    private final OrderItemRefundRepository orderItemRefundRepository;

    /**
     * Resolves order items by their IDs.
     * If orderItemIds is null/empty, returns all items of the order (full cancel/refund).
     * Validates each item belongs to the given order.
     */
    public Result<List<OrderItem>> resolveOrderItems(Order order, List<Long> orderItemIds) {
        if (orderItemIds == null || orderItemIds.isEmpty()) {
            return Result.success(order.getOrderItems());
        }

        List<OrderItem> items = new ArrayList<>();
        for (Long id : new LinkedHashSet<>(orderItemIds)) {
            OrderItem item = orderItemRepository.findById(id).orElse(null);
            if (item == null) {
                return Result.error(OrderErrorCodes.ORDER_ITEM_NOT_FOUND);
            }
            if (!item.getOrder().getId().equals(order.getId())) {
                return Result.error(OrderErrorCodes.ORDER_ITEM_NOT_BELONG_TO_ORDER);
            }
            items.add(item);
        }
        return Result.success(items);
    }

    public Result<Void> validateCancellableItems(List<OrderItem> items) {
        return requireUncompensated(items, OrderErrorCodes.ORDER_ITEM_ALREADY_CANCELLED);
    }

    public Result<Void> validateRefundableItems(List<OrderItem> items) {
        return requireUncompensated(items, OrderErrorCodes.ORDER_ITEM_ALREADY_REFUNDED);
    }

    private Result<Void> requireUncompensated(List<OrderItem> items, OrderErrorCodes errorCode) {
        boolean anyClosed = items.stream().anyMatch(item -> compensatedQuantity(item) >= item.getQuantity());
        return anyClosed ? Result.error(errorCode) : Result.success();
    }

    public CancellationPlan buildCancellationPlan(List<OrderItem> items, OrderCancelRequest request) {
        BigDecimal totalRefundAmount = BigDecimal.ZERO;
        List<OrderItemCancel> cancelRecords = new ArrayList<>();

        for (OrderItem item : items) {
            int availableToCancel = item.getQuantity() - compensatedQuantity(item);
            if (availableToCancel <= 0) {
                continue;
            }

            BigDecimal refundAmount = calculateCompensationAmount(item, availableToCancel);
            totalRefundAmount = totalRefundAmount.add(refundAmount);

            OrderItemCancel cancelRecord = OrderItemCancel.builder()
                    .orderItem(item)
                    .reason(request.getReason())
                    .reasonText(request.getReasonText())
                    .cancelledQuantity(availableToCancel)
                    .refundAmount(refundAmount)
                    .build();
            cancelRecords.add(cancelRecord);
        }

        return new CancellationPlan(cancelRecords, totalRefundAmount);
    }

    public RefundPlan buildRefundPlan(List<OrderItem> items, OrderRefundRequest request) {
        BigDecimal totalRefundAmount = BigDecimal.ZERO;
        List<OrderItemRefund> refundRecords = new ArrayList<>();

        for (OrderItem item : items) {
            int availableToRefund = item.getQuantity() - compensatedQuantity(item);
            if (availableToRefund <= 0) {
                continue;
            }

            BigDecimal refundAmount = calculateCompensationAmount(item, availableToRefund);
            totalRefundAmount = totalRefundAmount.add(refundAmount);

            OrderItemRefund refundRecord = OrderItemRefund.builder()
                    .orderItem(item)
                    .reason(request.getReason())
                    .reasonText(request.getReasonText())
                    .refundedQuantity(availableToRefund)
                    .refundAmount(refundAmount)
                    .build();
            refundRecords.add(refundRecord);
        }

        return new RefundPlan(refundRecords, totalRefundAmount);
    }

    /** True when every unit of the order was cancelled or refunded, in any mix. */
    public boolean isFullyCompensated(Order order) {
        if (order.getOrderItems() == null || order.getOrderItems().isEmpty()) return true;

        Set<Long> itemIds = order.getOrderItems().stream().map(OrderItem::getId).collect(Collectors.toSet());
        Map<Long, Integer> cancelled = quantities(orderItemCancelRepository.findCancelledQuantitiesByOrderItemIds(itemIds));
        Map<Long, Integer> refunded = quantities(orderItemRefundRepository.findRefundedQuantitiesByOrderItemIds(itemIds));

        return order.getOrderItems().stream().allMatch(item ->
                cancelled.getOrDefault(item.getId(), 0) + refunded.getOrDefault(item.getId(), 0) >= item.getQuantity());
    }

    private static Map<Long, Integer> quantities(List<OrderItemQuantitySum> rows) {
        return rows.stream().collect(Collectors.toMap(OrderItemQuantitySum::orderItemId, row -> (int) row.quantity()));
    }

    private int cancelledQuantity(OrderItem item) {
        Integer cancelled = orderItemCancelRepository.sumCancelledQuantityByOrderItem(item);
        return cancelled != null ? cancelled : 0;
    }

    private int refundedQuantity(OrderItem item) {
        Integer refunded = orderItemRefundRepository.sumRefundedQuantityByOrderItem(item);
        return refunded != null ? refunded : 0;
    }

    private int compensatedQuantity(OrderItem item) {
        return cancelledQuantity(item) + refundedQuantity(item);
    }

    private static BigDecimal calculateCompensationAmount(OrderItem item, int compensatedQuantity) {
        BigDecimal paidAmount = OrderAmountAllocator.amountOf(item);
        if (compensatedQuantity >= item.getQuantity()) {
            return paidAmount;
        }
        return paidAmount.multiply(BigDecimal.valueOf(compensatedQuantity))
                .divide(BigDecimal.valueOf(item.getQuantity()), 2, RoundingMode.HALF_UP);
    }

    public record CancellationPlan(List<OrderItemCancel> records, BigDecimal totalRefundAmount) {
    }

    public record RefundPlan(List<OrderItemRefund> records, BigDecimal totalRefundAmount) {
    }
}
