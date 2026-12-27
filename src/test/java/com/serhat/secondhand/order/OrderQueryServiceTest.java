package com.serhat.secondhand.order;

import java.util.UUID;
import org.springframework.data.domain.PageImpl;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.listing.domain.entity.SportsListing;
import com.serhat.secondhand.inventory.application.InventoryService;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.order.application.port.OrderEscrowPort;
import com.serhat.secondhand.order.application.CompletedOrderCache;
import com.serhat.secondhand.order.application.OrderQueryService;
import com.serhat.secondhand.order.application.OrderValidationService;
import com.serhat.secondhand.order.dto.OrderDto;
import com.serhat.secondhand.order.dto.OrderListFilter;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.order.mapper.OrderMapper;
import com.serhat.secondhand.order.policy.OrderViewPolicy;
import com.serhat.secondhand.order.entity.enums.OrderAction;
import com.serhat.secondhand.order.repository.OrderItemCancelRepository;
import com.serhat.secondhand.order.repository.OrderItemRefundRepository;
import com.serhat.secondhand.order.repository.OrderRepository;
import com.serhat.secondhand.user.application.UserService;
import org.junit.jupiter.api.Test;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;

import java.math.BigDecimal;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.*;

class OrderQueryServiceTest {

    private final InventoryService inventoryService = mock(InventoryService.class);

    /** Every order line shows its listing with the stock; one query per page, not one per line. */
    @Test
    void userOrders_readTheStockOfAllLinesOnce() {
        OrderRepository orderRepository = mock(OrderRepository.class);
        OrderMapper orderMapper = mock(OrderMapper.class);
        OrderQueryService service = new OrderQueryService(orderRepository, orderMapper,
                mock(OrderEscrowPort.class), mock(UserService.class), mock(OrderValidationService.class),
                mock(OrderItemCancelRepository.class), mock(OrderItemRefundRepository.class), viewPolicy(), inventoryService, new CompletedOrderCache());
        SportsListing first = SportsListing.builder().id(UUID.randomUUID()).build();
        SportsListing second = SportsListing.builder().id(UUID.randomUUID()).build();
        Map<UUID, Integer> stock = Map.of(first.getId(), 1, second.getId(), 2);
        when(inventoryService.getAvailableQuantities(List.of(first, second))).thenReturn(stock);
        Page<Order> page = new PageImpl<>(List.of(orderOf(1L, first), orderOf(2L, second)));
        when(orderRepository.findByUserIdAndDeliveryMethod(eq(7L), isNull(), any(), isNull(), any())).thenReturn(page);
        when(orderMapper.toDto(any(), eq(stock), any(), any(), any(), any(), any(), any())).thenReturn(OrderDto.builder().build());

        service.getUserOrders(7L, OrderListFilter.NONE, PageRequest.of(0, 10));

        verify(inventoryService, times(1)).getAvailableQuantities(any());
        verify(orderMapper, times(2)).toDto(any(), eq(stock), any(), any(), any(), any(), any(), any());
        verify(inventoryService, never()).getAvailableQuantity(any());
    }

    private static Order orderOf(Long id, SportsListing listing) {
        return Order.builder().id(id).orderItems(List.of(OrderItem.builder().id(id).listing(listing).build())).build();
    }

    @Test
    void sellerOrderDto_hidesMeetupVerificationCode() {
        OrderRepository orderRepository = mock(OrderRepository.class);
        OrderMapper orderMapper = mock(OrderMapper.class);
        OrderQueryService service = new OrderQueryService(orderRepository, orderMapper,
                mock(OrderEscrowPort.class), mock(UserService.class), mock(OrderValidationService.class),
                mock(OrderItemCancelRepository.class), mock(OrderItemRefundRepository.class), viewPolicy(), inventoryService, new CompletedOrderCache());

        Order order = Order.builder().id(1L).build();
        when(orderRepository.findByIdForSeller(1L, 10L)).thenReturn(Optional.of(order));
        OrderDto mapped = OrderDto.builder().meetupVerificationCode("123456").build();
        when(orderMapper.toDto(eq(order), any(), any(), any(), any(), any(), any(), any())).thenReturn(mapped);

        Result<OrderDto> result = service.getSellerOrderById(1L, 10L);

        assertThat(result.isSuccess()).isTrue();
        assertThat(result.getData().getMeetupVerificationCode()).isNull();
    }

    @Test
    void userOrders_withoutStatusFilter_queriesEveryStatus() {
        OrderRepository orderRepository = mock(OrderRepository.class);
        OrderQueryService service = new OrderQueryService(orderRepository, mock(OrderMapper.class),
                mock(OrderEscrowPort.class), mock(UserService.class), mock(OrderValidationService.class),
                mock(OrderItemCancelRepository.class), mock(OrderItemRefundRepository.class), viewPolicy(), inventoryService, new CompletedOrderCache());
        when(orderRepository.findByUserIdAndDeliveryMethod(eq(7L), isNull(), any(), isNull(), any())).thenReturn(Page.empty());

        service.getUserOrders(7L, OrderListFilter.NONE, PageRequest.of(0, 10));

        verify(orderRepository).findByUserIdAndDeliveryMethod(eq(7L), isNull(), eq(EnumSet.allOf(OrderStatus.class)), isNull(), any());
    }

    @Test
    void userOrders_withStatusFilter_passesRequestedStatuses_andBlankOrderNumberIsIgnored() {
        OrderRepository orderRepository = mock(OrderRepository.class);
        OrderQueryService service = new OrderQueryService(orderRepository, mock(OrderMapper.class),
                mock(OrderEscrowPort.class), mock(UserService.class), mock(OrderValidationService.class),
                mock(OrderItemCancelRepository.class), mock(OrderItemRefundRepository.class), viewPolicy(), inventoryService, new CompletedOrderCache());
        Set<OrderStatus> statuses = EnumSet.of(OrderStatus.SHIPPED, OrderStatus.DELIVERED);
        when(orderRepository.findByUserIdAndDeliveryMethod(eq(7L), isNull(), any(), isNull(), any())).thenReturn(Page.empty());

        service.getUserOrders(7L, new OrderListFilter(null, statuses, "  "), PageRequest.of(0, 10));

        verify(orderRepository).findByUserIdAndDeliveryMethod(eq(7L), isNull(), eq(statuses), isNull(), any());
    }

    @Test
    void sellerOrderDto_hidesOrderLevelMoney_andCarriesEscrowSellerTotalAndActions() {
        OrderRepository orderRepository = mock(OrderRepository.class);
        OrderMapper orderMapper = mock(OrderMapper.class);
        OrderEscrowPort escrowService = mock(OrderEscrowPort.class);
        OrderViewPolicy viewPolicy = viewPolicy();
        OrderQueryService service = new OrderQueryService(orderRepository, orderMapper,
                escrowService, mock(UserService.class), mock(OrderValidationService.class),
                mock(OrderItemCancelRepository.class), mock(OrderItemRefundRepository.class), viewPolicy, inventoryService, null);

        Order order = Order.builder().id(1L).status(OrderStatus.CONFIRMED).build();
        when(orderRepository.findByIdForSeller(1L, 10L)).thenReturn(Optional.of(order));
        when(viewPolicy.sellerView(order, 10L)).thenReturn(
                new OrderViewPolicy.View(Set.of(OrderAction.SHIP), null, null, null, null));
        when(escrowService.sellerEarningsByOrderIds(List.of(1L), 10L)).thenReturn(Map.of(1L,
                new OrderEscrowPort.SellerOrderEarnings(new BigDecimal("86.00"), new BigDecimal("6.00"), BigDecimal.ZERO, new BigDecimal("80.00"))));
        OrderDto mapped = OrderDto.builder()
                .totalAmount(new BigDecimal("250.00"))
                .subtotal(new BigDecimal("270.00"))
                .couponCode("SAVE20")
                .couponDiscount(new BigDecimal("20.00"))
                .discountTotal(new BigDecimal("20.00"))
                .build();
        when(orderMapper.toDto(eq(order), any(), any(), any(), any(), any(), any(), any())).thenReturn(mapped);

        OrderDto dto = service.getSellerOrderById(1L, 10L).getData();

        assertThat(dto.getSellerTotal()).isEqualByComparingTo("80.00");
        assertThat(dto.getSellerGross()).isEqualByComparingTo("86.00");
        assertThat(dto.getSellerCommission()).isEqualByComparingTo("6.00");
        assertThat(dto.getAllowedActions()).containsExactly(OrderAction.SHIP);
        assertThat(dto.getTotalAmount()).isNull();
        assertThat(dto.getSubtotal()).isNull();
        assertThat(dto.getCouponCode()).isNull();
        assertThat(dto.getCouponDiscount()).isNull();
        assertThat(dto.getDiscountTotal()).isNull();
    }

    private static OrderViewPolicy viewPolicy() {
        OrderViewPolicy policy = mock(OrderViewPolicy.class);
        when(policy.sellerView(any(), any())).thenReturn(new OrderViewPolicy.View(Set.of(), null, null, null, null));
        when(policy.buyerView(any())).thenReturn(new OrderViewPolicy.View(Set.of(), null, null, null, null));
        return policy;
    }
}
