package com.serhat.secondhand.order.repository.projection;

public record OrderItemQuantitySum(Long orderItemId, long quantity) {
    public OrderItemQuantitySum(Long orderItemId, Long quantity) {
        this(orderItemId, quantity != null ? quantity : 0L);
    }
}
