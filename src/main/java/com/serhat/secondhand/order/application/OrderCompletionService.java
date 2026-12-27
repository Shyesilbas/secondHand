package com.serhat.secondhand.order.application;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.order.application.port.OrderEscrowPort;
import com.serhat.secondhand.order.application.event.OrderCompletedEvent;
import com.serhat.secondhand.order.application.event.OrderStatusChangedEvent;
import com.serhat.secondhand.order.dto.OrderDto;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.order.mapper.OrderMapper;
import com.serhat.secondhand.order.policy.OrderCompletionPolicy;
import com.serhat.secondhand.order.repository.OrderRepository;
import com.serhat.secondhand.order.util.OrderErrorCodes;
import com.serhat.secondhand.order.validator.OrderStatusConsistencyLogger;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
@Transactional
public class OrderCompletionService {

    private final OrderRepository orderRepository;
    private final OrderMapper orderMapper;
    private final OrderStatusConsistencyLogger orderStatusConsistencyLogger;
    private final OrderEscrowPort orderEscrowPort;
    private final OrderValidationService orderValidationService;
    private final OrderLogService orderLog;
    private final OrderCompletionPolicy orderCompletionPolicy;
    private final ApplicationEventPublisher eventPublisher;

    public Result<OrderDto> completeOrder(Long orderId, User user) {
        Result<Order> orderResult = validateOrderForCompletion(orderId, user);
        if (orderResult.isError()) return orderResult.propagateError();

        Order order = orderResult.getData();

        Result<Void> releaseResult = releaseEscrowsForOrder(order);
        if (releaseResult.isError()) return escrowReleaseFailed();

        order.applyCompletion();
        Order savedOrder = orderRepository.save(order);

        eventPublisher.publishEvent(new OrderCompletedEvent(savedOrder, user, false));

        orderLog.logOrderCompleted(order.getOrderNumber(), false);
        return Result.success(orderMapper.toDto(savedOrder));
    }

    public Result<OrderDto> confirmHandoverCompletion(String orderNumber, boolean confirmed, User user) {
        if (!confirmed) {
            return Result.error("You must check the confirmation checkbox to finalize", "CONFIRMATION_REQUIRED");
        }

        Order order = orderRepository.findByOrderNumberWithItemsAndSellers(orderNumber)
                .orElse(null);
        if (order == null) {
            return Result.error(OrderErrorCodes.ORDER_NOT_FOUND);
        }

        boolean isBuyer = order.getUser().getId().equals(user.getId());
        boolean isSeller = order.getOrderItems().stream()
                .anyMatch(item -> item.getSeller().getId().equals(user.getId()));

        if (!isBuyer && !isSeller) {
            return Result.error(OrderErrorCodes.NOT_AUTHORIZED_FOR_ORDER);
        }

        Result<Void> handoverValidation = orderCompletionPolicy.validateHandoverConfirmable(order, isBuyer);
        if (handoverValidation.isError()) return handoverValidation.propagateError();

        Result<Void> releaseResult = releaseEscrowsForOrder(order);
        if (releaseResult.isError()) return escrowReleaseFailed();

        OrderStatus oldStatus = order.getStatus();
        order.applyCompletion();
        order.setCompletedByUser(user);
        order.setCompletedAt(LocalDateTime.now());
        
        Order savedOrder = orderRepository.save(order);

        eventPublisher.publishEvent(new OrderCompletedEvent(savedOrder, user, false));
        eventPublisher.publishEvent(new OrderStatusChangedEvent(savedOrder, oldStatus.name(), OrderStatus.COMPLETED.name()));

        orderLog.logOrderCompleted(order.getOrderNumber(), false);
        return Result.success(orderMapper.toDto(savedOrder));
    }

    private Result<Order> validateOrderForCompletion(Long orderId, User user) {
        Result<Order> orderResult = orderValidationService.validateOwnership(orderId, user);
        if (orderResult.isError()) return orderResult;

        Order order = orderResult.getData();

        Result<Void> completionValidationResult = orderCompletionPolicy.validateCompletable(order);
        if (completionValidationResult.isError()) return completionValidationResult.propagateError();

        orderStatusConsistencyLogger.logIfInconsistent(order);

        return Result.success(order);
    }

    private Result<OrderDto> escrowReleaseFailed() {
        return Result.error(
                "Order completion failed during escrow release",
                OrderErrorCodes.ORDER_COMPLETION_ESCROW_RELEASE_FAILED.getCode()
        );
    }

    private Result<Void> releaseEscrowsForOrder(Order order) {
        Result<Void> orchestratorResult = orderEscrowPort.release(order);
        
        if (orchestratorResult.isError()) {
            return orchestratorResult.propagateError();
        } else {
            return Result.success();
        }
    }
}

