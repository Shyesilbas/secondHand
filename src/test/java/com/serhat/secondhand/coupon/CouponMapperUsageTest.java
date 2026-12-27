package com.serhat.secondhand.coupon;

import com.serhat.secondhand.coupon.dto.ActiveCouponDto;
import com.serhat.secondhand.coupon.dto.CouponDto;
import com.serhat.secondhand.coupon.entity.Coupon;
import com.serhat.secondhand.coupon.mapper.CouponMapper;
import com.serhat.secondhand.coupon.repository.CouponRedemptionRepository;
import com.serhat.secondhand.coupon.repository.projection.CouponCount;
import com.serhat.secondhand.coupon.repository.projection.CouponUsageCount;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

/** The remaining uses of a coupon list come from one grouped query, not from one or two counts per coupon. */
class CouponMapperUsageTest {

    private final CouponRedemptionRepository redemptions = mock(CouponRedemptionRepository.class);
    private final CouponMapper mapper = new CouponMapper(redemptions);

    private static Coupon coupon(String code, Integer global, Integer perUser) {
        return Coupon.builder().id(UUID.randomUUID()).code(code).usageLimitGlobal(global).usageLimitPerUser(perUser).build();
    }

    @Test
    void activeCoupons_countAllRedemptionsWithOneQuery() {
        Coupon used = coupon("USED", 10, 2);
        Coupon overused = coupon("OVER", 3, null);
        Coupon untouched = coupon("NEW", 5, 1);
        Coupon unlimited = coupon("FREE", null, null);
        when(redemptions.countUsageByCouponIds(List.of(used.getId(), overused.getId(), untouched.getId()), 7L)).thenReturn(List.of(
                new CouponUsageCount(used.getId(), 4L, 1L), new CouponUsageCount(overused.getId(), 9L, 0L)));

        List<ActiveCouponDto> dtos = mapper.toActiveDtos(List.of(used, overused, untouched, unlimited), User.builder().id(7L).build());

        assertThat(dtos).extracting(ActiveCouponDto::getUsageRemainingGlobal).containsExactly(6, 0, 5, null);
        assertThat(dtos).extracting(ActiveCouponDto::getUsageRemainingPerUser).containsExactly(1, null, 1, null);
        verify(redemptions, times(1)).countUsageByCouponIds(any(), any());
        verifyNoMoreInteractions(redemptions);
    }

    @Test
    void adminList_countsGlobalUsageWithOneQuery_andNoneWithoutALimit() {
        Coupon limited = coupon("A", 10, null);
        Coupon unlimited = coupon("B", null, 1);
        when(redemptions.countByCouponIds(List.of(limited.getId()))).thenReturn(List.of(new CouponCount(limited.getId(), 3L)));

        assertThat(mapper.toDtos(List.of(limited, unlimited))).extracting(CouponDto::getUsageRemainingGlobal).containsExactly(7, null);
        verify(redemptions, times(1)).countByCouponIds(any());

        assertThat(mapper.toDto(unlimited).getUsageRemainingGlobal()).isNull();
        verifyNoMoreInteractions(redemptions);
    }
}
