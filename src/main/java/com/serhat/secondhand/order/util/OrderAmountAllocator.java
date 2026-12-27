package com.serhat.secondhand.order.util;

import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.OrderItem;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;

/**
 * Splits what the buyer pays for the items of an order (total after coupon, without cargo fee) across its lines,
 * weighted by line total. The last line by id takes the rounding remainder, so the shares always add up to the
 * paid total. Payment, escrow and cancel/refund records all read their line amounts here.
 */
public final class OrderAmountAllocator {

    private static final int MONEY_SCALE = 2;

    private OrderAmountAllocator() {
    }

    public record ItemAmount(OrderItem item, BigDecimal amount) {
    }

    public static List<ItemAmount> allocate(Order order) {
        if (order == null || order.getOrderItems() == null || order.getOrderItems().isEmpty()) {
            return List.of();
        }
        List<OrderItem> items = new ArrayList<>(order.getOrderItems());
        items.sort(Comparator.comparing(OrderItem::getId, Comparator.nullsLast(Long::compareTo)));

        BigDecimal subtotal = items.stream()
                .map(OrderItem::getTotalPrice)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (subtotal.signum() <= 0) {
            return items.stream().map(item -> new ItemAmount(item, BigDecimal.ZERO)).toList();
        }

        BigDecimal payable = order.getTotalAmount() != null ? order.getTotalAmount() : subtotal;
        payable = payable.max(BigDecimal.ZERO).min(subtotal).setScale(MONEY_SCALE, RoundingMode.HALF_UP);

        List<ItemAmount> result = new ArrayList<>(items.size());
        BigDecimal remaining = payable;
        for (int i = 0; i < items.size(); i++) {
            OrderItem item = items.get(i);
            BigDecimal share = i == items.size() - 1 ? remaining : share(payable, item, subtotal).min(remaining);
            result.add(new ItemAmount(item, share));
            remaining = remaining.subtract(share);
        }
        return result;
    }

    /** The paid share of one line; fails when the line does not belong to its order. */
    public static BigDecimal amountOf(OrderItem item) {
        return allocate(item.getOrder()).stream()
                .filter(share -> share.item() == item || Objects.equals(share.item().getId(), item.getId()))
                .map(ItemAmount::amount)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Order item " + item.getId() + " is not part of its order"));
    }

    private static BigDecimal share(BigDecimal payable, OrderItem item, BigDecimal subtotal) {
        BigDecimal lineTotal = item.getTotalPrice() != null ? item.getTotalPrice() : BigDecimal.ZERO;
        return payable.multiply(lineTotal).divide(subtotal, MONEY_SCALE, RoundingMode.HALF_UP);
    }
}
