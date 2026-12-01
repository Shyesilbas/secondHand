package com.serhat.secondhand.coupon.validator;

import com.serhat.secondhand.coupon.entity.Coupon;
import com.serhat.secondhand.coupon.entity.CouponAudience;
import com.serhat.secondhand.coupon.entity.CouponDiscountKind;
import com.serhat.secondhand.coupon.repository.CouponRedemptionRepository;
import com.serhat.secondhand.order.repository.OrderRepository;
import com.serhat.secondhand.payment.entity.PaymentStatus;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class CouponDormantAudienceTest {

    private CouponRedemptionRepository redemptionRepository;
    private OrderRepository orderRepository;
    private CouponValidator validator;

    @BeforeEach
    void setUp() {
        redemptionRepository = mock(CouponRedemptionRepository.class);
        orderRepository = mock(OrderRepository.class);
        validator = new CouponValidator(redemptionRepository, orderRepository);
    }

    @Test
    void noOrderInLastDaysRequiresPositiveInactivityDaysAndChecksCutoff() {
        Coupon invalid = Coupon.builder()
                .code("DORMANT30")
                .audience(CouponAudience.NO_ORDER_IN_LAST_DAYS)
                .inactivityDays(0)
                .discountKind(CouponDiscountKind.ORDER_PERCENT)
                .value(BigDecimal.TEN)
                .build();
        assertThat(validator.validateForCreateOrUpdate(invalid).isError()).isTrue();

        Coupon valid = Coupon.builder()
                .code("DORMANT30")
                .audience(CouponAudience.NO_ORDER_IN_LAST_DAYS)
                .inactivityDays(30)
                .discountKind(CouponDiscountKind.ORDER_PERCENT)
                .value(BigDecimal.TEN)
                .build();
        assertThat(validator.validateForCreateOrUpdate(valid).isSuccess()).isTrue();

        User user = User.builder().id(10L).accountVerified(true).build();
        when(orderRepository.countByUser_IdAndPaymentStatusAndCreatedAtGreaterThanEqual(
                eq(10L), eq(PaymentStatus.COMPLETED), any(LocalDateTime.class)))
                .thenReturn(0L);
        assertThat(validator.validateUserEligible(valid, user).isSuccess()).isTrue();

        when(orderRepository.countByUser_IdAndPaymentStatusAndCreatedAtGreaterThanEqual(
                eq(10L), eq(PaymentStatus.COMPLETED), any(LocalDateTime.class)))
                .thenReturn(1L);
        assertThat(validator.validateUserEligible(valid, user).isError()).isTrue();
    }

    @Test
    void returningDormantBuyersRequiresHistoricalOrderAndNoRecentOrder() {
        Coupon winback = Coupon.builder()
                .code("WINBACK60")
                .audience(CouponAudience.RETURNING_DORMANT_BUYERS)
                .inactivityDays(60)
                .discountKind(CouponDiscountKind.ORDER_FIXED)
                .value(new BigDecimal("100"))
                .build();
        User buyer = User.builder().id(22L).accountVerified(true).build();

        // Never ordered -> not eligible for returning win-back
        when(orderRepository.countByUser_IdAndPaymentStatus(22L, PaymentStatus.COMPLETED)).thenReturn(0L);
        assertThat(validator.validateUserEligible(winback, buyer).isError()).isTrue();

        // Ordered historically, none in last 60 days -> eligible
        when(orderRepository.countByUser_IdAndPaymentStatus(22L, PaymentStatus.COMPLETED)).thenReturn(3L);
        when(orderRepository.countByUser_IdAndPaymentStatusAndCreatedAtGreaterThanEqual(
                eq(22L), eq(PaymentStatus.COMPLETED), any(LocalDateTime.class)))
                .thenReturn(0L);
        assertThat(validator.validateUserEligible(winback, buyer).isSuccess()).isTrue();
    }

    @Test
    void verifiedUsersOnlyChecksAccountVerifiedFlag() {
        Coupon verifiedCoupon = Coupon.builder()
                .code("VERIFIED15")
                .audience(CouponAudience.VERIFIED_USERS_ONLY)
                .discountKind(CouponDiscountKind.ORDER_PERCENT)
                .value(new BigDecimal("15"))
                .build();

        User unverified = User.builder().id(1L).accountVerified(false).build();
        User verified = User.builder().id(2L).accountVerified(true).build();

        assertThat(validator.validateUserEligible(verifiedCoupon, unverified).isError()).isTrue();
        assertThat(validator.validateUserEligible(verifiedCoupon, verified).isSuccess()).isTrue();
    }
}
