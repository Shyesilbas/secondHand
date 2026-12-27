package com.serhat.secondhand.order.application.adapter;

import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.order.repository.OrderItemRepository;
import com.serhat.secondhand.payment.port.out.OrderItemQuantityPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
@RequiredArgsConstructor
public class OrderItemQuantityAdapter implements OrderItemQuantityPort {

    private final OrderItemRepository orderItemRepository;

    @Override
    public Optional<Integer> findQuantityByOrderItemId(Long orderItemId) {
        return orderItemRepository.findById(orderItemId).map(OrderItem::getQuantity);
    }
}
