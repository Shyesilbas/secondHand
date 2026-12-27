package com.serhat.secondhand.order.util;

import com.serhat.secondhand.order.application.OrderItemCompensationPlanner;
import com.serhat.secondhand.order.dto.OrderCancelRequest;
import com.serhat.secondhand.order.dto.OrderRefundRequest;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.order.entity.OrderItemCancel;
import com.serhat.secondhand.order.repository.OrderItemCancelRepository;
import com.serhat.secondhand.order.repository.OrderItemRefundRepository;
import com.serhat.secondhand.order.repository.OrderItemRepository;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Payment, escrow and cancel/refund records must agree on every line to the last kurus. */
class OrderAmountAllocatorTest {

    private final OrderItemRepository items = mock(OrderItemRepository.class);
    private final OrderItemCancelRepository cancels = mock(OrderItemCancelRepository.class);
    private final OrderItemCompensationPlanner planner =
            new OrderItemCompensationPlanner(items, cancels, mock(OrderItemRefundRepository.class));

    private static Order order(String total, String... lineTotals) {
        Order order = new Order();
        order.setId(1L);
        List<OrderItem> lines = new ArrayList<>();
        for (int i = 0; i < lineTotals.length; i++) {
            lines.add(OrderItem.builder().id(i + 1L).order(order).quantity(2)
                    .totalPrice(lineTotals[i] == null ? null : new BigDecimal(lineTotals[i])).build());
        }
        order.setOrderItems(lines);
        order.setTotalAmount(total == null ? null : new BigDecimal(total));
        return order;
    }

    private static List<BigDecimal> amounts(Order order) {
        return OrderAmountAllocator.allocate(order).stream().map(OrderAmountAllocator.ItemAmount::amount).toList();
    }

    @Test
    void lastLineTakesTheRoundingRemainder() {
        // 100 / 3 rounds to 33.33 three times: one kurus would be lost.
        assertThat(amounts(order("100.00", "50.00", "50.00", "50.00")))
                .containsExactly(new BigDecimal("33.33"), new BigDecimal("33.33"), new BigDecimal("33.34"));
    }

    @Test
    void sharesNeverExceedThePaidTotalWhenRoundingUp() {
        // Every line rounds 0.005 up; the last one gets what is left.
        assertThat(amounts(order("0.02", "1.00", "1.00", "1.00", "1.00")))
                .extracting(BigDecimal::toPlainString).containsExactly("0.01", "0.01", "0.00", "0.00");
    }

    @Test
    void totalIsClampedBetweenZeroAndTheItemSubtotal() {
        assertThat(amounts(order("90.00", "10.00", "20.00"))).containsExactly(new BigDecimal("10.00"), new BigDecimal("20.00"));
        assertThat(amounts(order("-5.00", "10.00", "20.00"))).allMatch(a -> a.signum() == 0);
        assertThat(amounts(order(null, "10.00", "20.00"))).containsExactly(new BigDecimal("10.00"), new BigDecimal("20.00"));
        assertThat(amounts(order("10.00", null, "0.00"))).allMatch(a -> a.signum() == 0);
        assertThat(OrderAmountAllocator.allocate(null)).isEmpty();
    }

    @Test
    void cancelAndRefundRecordsAddUpToWhatTheBuyerPaid() {
        Order order = order("100.00", "50.00", "50.00", "50.00");

        var cancel = planner.buildCancellationPlan(order.getOrderItems(), new OrderCancelRequest());
        var refund = planner.buildRefundPlan(order.getOrderItems(), new OrderRefundRequest());

        assertThat(cancel.totalRefundAmount()).isEqualByComparingTo("100.00");
        assertThat(cancel.records()).extracting(OrderItemCancel::getRefundAmount).isEqualTo(amounts(order));
        assertThat(refund.totalRefundAmount()).isEqualByComparingTo("100.00");
    }

    @Test
    void lineCancelledAloneGetsTheSameShareAsInAFullCancellation() {
        Order order = order("100.00", "50.00", "50.00", "50.00");

        var plan = planner.buildCancellationPlan(List.of(order.getOrderItems().get(2)), new OrderCancelRequest());

        assertThat(plan.totalRefundAmount()).isEqualByComparingTo("33.34");
    }

    @Test
    void anAlreadyCancelledUnitIsNotPaidBackAgain() {
        Order order = order("100.00", "50.00", "50.00", "50.00");
        OrderItem line = order.getOrderItems().get(0);
        when(cancels.sumCancelledQuantityByOrderItem(line)).thenReturn(1);

        assertThat(planner.buildCancellationPlan(List.of(line), new OrderCancelRequest()).totalRefundAmount())
                .isEqualByComparingTo("16.67");
    }

    @Test
    void repeatedItemIdIsCompensatedOnce() {
        Order order = order("30.00", "10.00", "20.00");
        when(items.findById(1L)).thenReturn(Optional.of(order.getOrderItems().get(0)));

        assertThat(planner.resolveOrderItems(order, List.of(1L, 1L)).getData()).hasSize(1);
    }

    @Test
    void lineFromAnotherOrderIsRefused() {
        OrderItem stranger = OrderItem.builder().id(99L).order(order("10.00", "10.00")).build();

        assertThatThrownBy(() -> OrderAmountAllocator.amountOf(stranger)).isInstanceOf(IllegalStateException.class);
    }
}
