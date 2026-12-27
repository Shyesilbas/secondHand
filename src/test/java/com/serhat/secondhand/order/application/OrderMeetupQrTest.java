package com.serhat.secondhand.order.application;

import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.mapper.OrderMapper;
import com.serhat.secondhand.order.repository.OrderRepository;
import com.serhat.secondhand.order.util.OrderErrorCodes;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class OrderMeetupQrTest {

    private final OrderRepository orderRepository = mock(OrderRepository.class);
    private final OrderMeetupService service = new OrderMeetupService(
            orderRepository,
            mock(OrderMapper.class),
            mock(OrderLogService.class),
            mock(ApplicationEventPublisher.class));

    @Test
    void missingOrder_throwsOrderNotFoundBusinessException() {
        User buyer = User.builder().id(1L).build();
        when(orderRepository.findByOrderNumberWithItemsAndSellers("ORD-404")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.generateMeetupQrCode("ORD-404", buyer))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getErrorCode()).isEqualTo(OrderErrorCodes.ORDER_NOT_FOUND.getCode());
                    assertThat(be.getHttpStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                });
    }

    @Test
    void nonBuyerCaller_throwsNotAuthorizedForOrderBusinessException() {
        User buyer = User.builder().id(1L).build();
        User stranger = User.builder().id(2L).build();
        Order order = Order.builder().orderNumber("ORD-1").user(buyer).build();
        when(orderRepository.findByOrderNumberWithItemsAndSellers("ORD-1")).thenReturn(Optional.of(order));

        assertThatThrownBy(() -> service.generateMeetupQrCode("ORD-1", stranger))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException be = (BusinessException) ex;
                    assertThat(be.getErrorCode()).isEqualTo(OrderErrorCodes.NOT_AUTHORIZED_FOR_ORDER.getCode());
                    assertThat(be.getHttpStatus()).isEqualTo(HttpStatus.FORBIDDEN);
                });
    }
}
