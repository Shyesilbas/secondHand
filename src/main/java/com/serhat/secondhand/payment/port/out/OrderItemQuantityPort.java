package com.serhat.secondhand.payment.port.out;

import java.util.Optional;

/** Outbound port to resolve an order item's quantity without coupling payment to order repositories. */
public interface OrderItemQuantityPort {
    Optional<Integer> findQuantityByOrderItemId(Long orderItemId);
}
