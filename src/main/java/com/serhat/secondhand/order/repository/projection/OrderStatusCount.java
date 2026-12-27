package com.serhat.secondhand.order.repository.projection;

import com.serhat.secondhand.order.entity.enums.OrderStatus;

public record OrderStatusCount(OrderStatus status, long count) {
}
