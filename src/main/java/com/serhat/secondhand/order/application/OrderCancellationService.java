package com.serhat.secondhand.order.application;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.order.application.port.OrderEscrowPort;
import com.serhat.secondhand.order.application.event.OrderCancellationCause;
import com.serhat.secondhand.order.application.event.OrderCancelledEvent;
import com.serhat.secondhand.order.dto.OrderCancelRequest;
import com.serhat.secondhand.order.dto.OrderDto;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.order.entity.OrderItemCancel;
import com.serhat.secondhand.order.entity.enums.CancelRefundReason;
import com.serhat.secondhand.order.entity.enums.DeliveryMethod;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.order.mapper.OrderMapper;
import com.serhat.secondhand.order.util.OrderErrorCodes;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.interceptor.TransactionAspectSupport;

import java.math.BigDecimal;
import java.util.List;
import com.serhat.secondhand.order.contract.OrderCancelledKafkaEvent;
import com.serhat.secondhand.order.outbox.OrderOutboxService;
import com.serhat.secondhand.order.util.OrderBusinessConstants;
import java.util.function.Predicate;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional
public class OrderCancellationService {

    private static final String REFUND_FAILED_MESSAGE = "Failed to process refund. Please contact support.";
    static final String SHIP_DEADLINE_REASON = "Not shipped within "
            + OrderBusinessConstants.SHIP_DEADLINE_HOURS + " hours";
    static final String SELLER_RESTRICTED_REASON = "Seller account restricted";
    static final String MEETUP_EXPIRED_REASON = "Meetup handover not completed within "
            + OrderBusinessConstants.MEETUP_STALE_DAYS + " days";

    private final OrderItemCompensationPlanner compensationPlanner;
    private final OrderCancellationValidationService validationService;
    private final OrderCompensationPersistenceService compensationPersistenceService;
    private final OrderEscrowPort orderEscrowPort;
    private final OrderLogService orderLog;
    private final OrderMapper orderMapper;
    private final ApplicationEventPublisher eventPublisher;
    private final OrderOutboxService orderOutboxService;

    public Result<OrderDto> cancelOrder(Long orderId, OrderCancelRequest request, User user) {
        Order orderStub = new Order();
        orderStub.setId(orderId);

        OrderCancellationValidationService.ValidationResult validation = validationService.validate(orderStub, request, user);
        if (validation.validationResult().isError()) {
            return validation.validationResult().propagateError();
        }

        Order order = validation.validatedOrder();
        List<OrderItem> itemsToCancel = validation.cancellableItems();

        return compensate(order, itemsToCancel, request, user,
                OrderCancellationCause.PARTICIPANT_REQUEST, "User requested cancellation");
    }

    /**
     * System cancellation of a paid cargo order the seller did not ship within
     * {@link com.serhat.secondhand.order.util.OrderBusinessConstants#SHIP_DEADLINE_HOURS}. Runs the same
     * compensation as a buyer cancellation (stock restore, escrow refund, events, outbox) for every item.
     * Must run inside the caller's transaction; a failed refund marks it rollback-only.
     */
    public Result<OrderDto> cancelUnshippedOrder(Long orderId) {
        return cancelBySystem(orderId, OrderCancellationService::isUnshippedCargo, OrderCancellationCause.SHIP_DEADLINE_MISSED,
                CancelRefundReason.DELAYED_DELIVERY, SHIP_DEADLINE_REASON);
    }

    /**
     * System cancellation of a paid, unshipped cargo order whose seller was banned by moderation. Same
     * compensation as {@link #cancelUnshippedOrder(Long)}; only the recorded reason and the messages differ.
     */
    public Result<OrderDto> cancelForRestrictedSeller(Long orderId) {
        return cancelBySystem(orderId, OrderCancellationService::isUnshippedCargo, OrderCancellationCause.SELLER_RESTRICTED,
                CancelRefundReason.OTHER, SELLER_RESTRICTED_REASON);
    }

    /**
     * System cancellation of a Safe Meetup order whose handover did not happen within
     * {@link com.serhat.secondhand.order.util.OrderBusinessConstants#MEETUP_STALE_DAYS} ({@code MEETUP_PENDING}
     * or {@code VERIFICATION_LOCKED}). Same compensation as {@link #cancelUnshippedOrder(Long)}, so stock is restored.
     */
    public Result<OrderDto> cancelStaleMeetupOrder(Long orderId) {
        return cancelBySystem(orderId, OrderCancellationService::isAwaitingHandover, OrderCancellationCause.MEETUP_EXPIRED,
                CancelRefundReason.OTHER, MEETUP_EXPIRED_REASON);
    }

    private static boolean isUnshippedCargo(Order order) {
        return order.getDeliveryMethod() == DeliveryMethod.CARGO
                && (order.getStatus() == OrderStatus.CONFIRMED || order.getStatus() == OrderStatus.PROCESSING);
    }

    private static boolean isAwaitingHandover(Order order) {
        return order.getDeliveryMethod() == DeliveryMethod.SAFE_MEETUP
                && (order.getStatus() == OrderStatus.MEETUP_PENDING || order.getStatus() == OrderStatus.VERIFICATION_LOCKED);
    }

    private Result<OrderDto> cancelBySystem(Long orderId, Predicate<Order> eligible,
                                            OrderCancellationCause cause, CancelRefundReason refundReason,
                                            String reasonText) {
        Result<Order> orderResult = compensationPersistenceService.reloadOrderWithItems(orderId);
        if (orderResult.isError()) {
            return orderResult.propagateError();
        }
        Order order = orderResult.getData();
        if (!eligible.test(order)) {
            return Result.error(OrderErrorCodes.ORDER_CANNOT_BE_CANCELLED);
        }

        List<OrderItem> items = order.getOrderItems();
        Result<Void> itemsValidation = compensationPlanner.validateCancellableItems(items);
        if (itemsValidation.isError()) {
            return itemsValidation.propagateError();
        }

        OrderCancelRequest request = new OrderCancelRequest();
        request.setReason(refundReason);
        request.setReasonText(reasonText);
        return compensate(order, items, request, order.getUser(), cause, reasonText);
    }

    /** Cancel records and stock, escrow refund, order status, events; the same for every cause. */
    private Result<OrderDto> compensate(Order order, List<OrderItem> items, OrderCancelRequest request, User actor,
                                        OrderCancellationCause cause, String reason) {
        OrderItemCompensationPlanner.CancellationPlan plan = compensationPlanner.buildCancellationPlan(items, request);
        if (plan.records().isEmpty()) {
            return Result.error(OrderErrorCodes.ORDER_ITEM_ALREADY_CANCELLED);
        }

        compensationPersistenceService.persistCancellationRecordsAndRestoreStock(plan.records());

        Result<Void> refundResult = processRefund(plan.records(), plan.totalRefundAmount(), order);
        if (refundResult.isError()) {
            return refundResult.propagateError();
        }

        Result<Order> reloaded = compensationPersistenceService.reloadOrderWithItems(order.getId());
        if (reloaded.isError()) {
            return reloaded.propagateError();
        }
        return finalizeCancellation(reloaded.getData(), actor, cause, reason);
    }

    private Result<Void> processRefund(List<OrderItemCancel> cancelRecords, BigDecimal totalRefundAmount, Order order) {
        User buyer = order.getUser();
        List<OrderItem> itemsToCancel = cancelRecords.stream().map(OrderItemCancel::getOrderItem).toList();

        Result<Void> orchestratorResult = orderEscrowPort.cancel(order, itemsToCancel);
        if (orchestratorResult.isError()) {
            TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
            return Result.error(REFUND_FAILED_MESSAGE, OrderErrorCodes.REFUND_FAILED.getCode());
        }

        orderLog.logRefundProcessed(totalRefundAmount, buyer.getId(), order.getOrderNumber());
        return Result.success();
    }

    private Result<OrderDto> finalizeCancellation(Order order, User user, OrderCancellationCause cause, String reason) {
        boolean allItemsCancelled = compensationPlanner.isFullyCompensated(order);
        order.applyCancellation(allItemsCancelled);
        if (allItemsCancelled) {
            orderEscrowPort.refundShippingFee(order);
        }

        Result<Order> savedOrderResult = compensationPersistenceService.saveOrderAndReload(order);
        if (savedOrderResult.isError()) {
            return savedOrderResult.propagateError();
        }

        Order finalOrder = savedOrderResult.getData();
        eventPublisher.publishEvent(new OrderCancelledEvent(finalOrder, user, cause));
        
        // Enqueue Transactional Outbox Event for Kafka
        List<OrderCancelledKafkaEvent.CancelledItemDetail> itemDetails =
                finalOrder.getOrderItems() != null ? finalOrder.getOrderItems().stream()
                        .map(item -> new OrderCancelledKafkaEvent.CancelledItemDetail(
                                item.getListing() != null ? item.getListing().getId() : null,
                                item.getQuantity(),
                                item.getTotalPrice()
                        )).toList() : List.of();

        orderOutboxService.enqueueOrderCancelled(new OrderCancelledKafkaEvent(
                finalOrder.getId(),
                finalOrder.getOrderNumber(),
                finalOrder.getUser() != null ? finalOrder.getUser().getId() : null,
                finalOrder.getTotalAmount(),
                itemDetails,
                reason
        ));

        orderLog.logOrderCancelled(order.getOrderNumber(), !allItemsCancelled, cause.isSystemCancellation() ? null : user.getId());
        return Result.success(orderMapper.toDto(finalOrder));
    }
}
