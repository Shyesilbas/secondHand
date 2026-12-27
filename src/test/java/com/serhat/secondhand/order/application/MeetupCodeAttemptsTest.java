package com.serhat.secondhand.order.application;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.OrderItem;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.order.mapper.OrderMapper;
import com.serhat.secondhand.order.repository.OrderRepository;
import com.serhat.secondhand.order.util.MeetupCodes;
import com.serhat.secondhand.order.util.OrderBusinessConstants;
import com.serhat.secondhand.order.util.OrderErrorCodes;
import com.serhat.secondhand.testsupport.RecordingTransactions;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** A wrong handover code answers with an error, but the used attempt and the lock must be saved. */
class MeetupCodeAttemptsTest {

    @Test
    void wrongCodes_areCountedAndLockTheOrder() {
        User seller = User.builder().id(2L).build();
        Order order = Order.builder().id(1L).orderNumber("ORD-1").status(OrderStatus.MEETUP_PENDING).build();
        order.setOrderItems(List.of(OrderItem.builder().seller(seller).build()));
        MeetupCodes.issue(order);
        OrderRepository orders = mock(OrderRepository.class);
        when(orders.findByOrderNumberWithItemsAndSellers("ORD-1")).thenReturn(Optional.of(order));
        when(orders.save(any())).thenAnswer(i -> i.getArgument(0));
        RecordingTransactions transactions = new RecordingTransactions();
        OrderMeetupService service = transactions.proxy(new OrderMeetupService(orders, mock(OrderMapper.class),
                mock(OrderLogService.class), mock(ApplicationEventPublisher.class)));

        Result<Void> first = service.verifyMeetupCode("ORD-1", "wrong", seller);
        service.verifyMeetupCode("ORD-1", "wrong", seller);
        Result<Void> third = service.verifyMeetupCode("ORD-1", "wrong", seller);

        assertThat(first.getErrorCode()).isEqualTo(OrderErrorCodes.MEETUP_VERIFICATION_FAILED.getCode());
        assertThat(third.getErrorCode()).isEqualTo(OrderErrorCodes.VERIFICATION_LOCKED.getCode());
        assertThat(order.getStatus()).isEqualTo(OrderStatus.VERIFICATION_LOCKED);
        assertThat(transactions.commits()).isEqualTo(3);
        assertThat(transactions.rollbacks()).isZero();
    }

    @Test
    void newCode_clearsAttemptsAndLock_andReplacesTheOldOne() {
        Order order = Order.builder().verificationAttempts(3).verificationLockedUntil(LocalDateTime.now().plusMinutes(10)).build();

        MeetupCodes.issue(order);

        assertThat(order.getMeetupVerificationCode()).matches("\\d{6}");
        assertThat(MeetupCodes.matches(order, order.getMeetupVerificationCode())).isTrue();
        assertThat(MeetupCodes.matches(order, null)).isFalse();
        assertThat(order.getVerificationAttempts()).isZero();
        assertThat(order.getVerificationLockedUntil()).isNull();
    }

    @Test
    void codeAge_decidesExpiryAndRenewal() {
        Order order = Order.builder().build();
        assertThat(MeetupCodes.isExpired(order)).isFalse();
        assertThat(MeetupCodes.isJustIssued(order)).isFalse();

        MeetupCodes.issue(order);
        assertThat(MeetupCodes.isExpired(order)).isFalse();
        assertThat(MeetupCodes.isJustIssued(order)).isTrue();

        order.setMeetupVerificationCodeGeneratedAt(
                LocalDateTime.now().minusMinutes(OrderBusinessConstants.MEETUP_CODE_TTL_MINUTES).minusSeconds(1));
        assertThat(MeetupCodes.isExpired(order)).isTrue();
        assertThat(MeetupCodes.isJustIssued(order)).isFalse();
    }
}
