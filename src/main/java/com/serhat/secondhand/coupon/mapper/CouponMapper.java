package com.serhat.secondhand.coupon.mapper;

import com.serhat.secondhand.coupon.dto.ActiveCouponDto;
import com.serhat.secondhand.coupon.dto.CouponDto;
import com.serhat.secondhand.coupon.dto.CreateCouponRequest;
import com.serhat.secondhand.coupon.dto.UpdateCouponRequest;
import com.serhat.secondhand.coupon.entity.Coupon;
import com.serhat.secondhand.coupon.entity.CouponAudience;
import com.serhat.secondhand.coupon.repository.CouponRedemptionRepository;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class CouponMapper {

    private final CouponRedemptionRepository couponRedemptionRepository;

    public Coupon fromCreateRequest(CreateCouponRequest request) {
        boolean forAllLegacy = request.getForAllUsers() == null || Boolean.TRUE.equals(request.getForAllUsers());
        CouponAudience audience = resolveAudience(request.getAudience(), forAllLegacy);
        boolean forAllUsersFlag = audience == CouponAudience.ALL_USERS;

        LinkedHashSet<Long> eligible = buildEligibleIdsForAudience(audience, request.getEligibleUserIds());

        return Coupon.builder()
                .code(request.getCode())
                .title(request.getTitle())
                .description(request.getDescription())
                .audience(audience)
                .inactivityDays(request.getInactivityDays())
                .forAllUsers(forAllUsersFlag)
                .eligibleUserIds(eligible)
                .active(request.isActive())
                .startsAt(request.getStartsAt())
                .endsAt(request.getEndsAt())
                .discountKind(request.getDiscountKind())
                .value(request.getValue())
                .minSubtotal(request.getMinSubtotal())
                .maxDiscount(request.getMaxDiscount())
                .eligibleTypes(request.getEligibleTypes())
                .usageLimitGlobal(request.getUsageLimitGlobal())
                .usageLimitPerUser(request.getUsageLimitPerUser())
                .build();
    }

    private LinkedHashSet<Long> buildEligibleIdsForAudience(CouponAudience audience, Set<Long> requestIds) {
        if (audience != CouponAudience.USER_ID_LIST) {
            return new LinkedHashSet<>();
        }
        if (requestIds == null || requestIds.isEmpty()) {
            return new LinkedHashSet<>();
        }
        return new LinkedHashSet<>(requestIds);
    }

    private CouponAudience resolveAudience(CouponAudience explicit, boolean forAllLegacy) {
        if (explicit != null) {
            return explicit;
        }
        return forAllLegacy ? CouponAudience.ALL_USERS : CouponAudience.USER_ID_LIST;
    }

    /** Mutates coupon.audience when request carries audience or legacy forAllUsers. */
    private void syncLegacyFlagsFromAudience(Coupon coupon, UpdateCouponRequest request) {
        if (request.getAudience() != null) {
            coupon.setAudience(request.getAudience());
        } else if (request.getForAllUsers() != null) {
            coupon.setAudience(Boolean.TRUE.equals(request.getForAllUsers())
                    ? CouponAudience.ALL_USERS
                    : CouponAudience.USER_ID_LIST);
        }
    }

    public void applyUpdate(Coupon coupon, UpdateCouponRequest request) {
        syncLegacyFlagsFromAudience(coupon, request);
        if (request.getTitle() != null) {
            coupon.setTitle(request.getTitle());
        }
        if (request.getDescription() != null) {
            coupon.setDescription(request.getDescription());
        }
        if (request.getForAllUsers() != null) {
            coupon.setForAllUsers(request.getForAllUsers());
        }
        if (request.getInactivityDays() != null) {
            coupon.setInactivityDays(request.getInactivityDays());
        }
        if (request.getEligibleUserIds() != null) {
            coupon.setEligibleUserIds(new LinkedHashSet<>(request.getEligibleUserIds()));
        }
        if (request.getActive() != null) {
            coupon.setActive(request.getActive());
        }
        if (request.getStartsAt() != null) {
            coupon.setStartsAt(request.getStartsAt());
        }
        if (request.getEndsAt() != null) {
            coupon.setEndsAt(request.getEndsAt());
        }
        if (request.getDiscountKind() != null) {
            coupon.setDiscountKind(request.getDiscountKind());
        }
        if (request.getValue() != null) {
            coupon.setValue(request.getValue());
        }
        if (request.getMinSubtotal() != null) {
            coupon.setMinSubtotal(request.getMinSubtotal());
        }
        if (request.getMaxDiscount() != null) {
            coupon.setMaxDiscount(request.getMaxDiscount());
        }
        if (request.getEligibleTypes() != null) {
            coupon.setEligibleTypes(request.getEligibleTypes());
        }
        if (request.getUsageLimitGlobal() != null) {
            coupon.setUsageLimitGlobal(request.getUsageLimitGlobal());
        }
        if (request.getUsageLimitPerUser() != null) {
            coupon.setUsageLimitPerUser(request.getUsageLimitPerUser());
        }
    }

    private static Integer remaining(Integer limit, long used) {
        return limit == null ? null : Math.max(0, limit - (int) used);
    }

    public CouponDto toDto(Coupon coupon) {
        return toDtos(List.of(coupon)).get(0);
    }

    /** Reads the redemption counts of all coupons with one query. */
    public List<CouponDto> toDtos(List<Coupon> coupons) {
        List<UUID> limited = coupons.stream()
                .filter(coupon -> coupon.getUsageLimitGlobal() != null)
                .map(Coupon::getId)
                .toList();
        Map<UUID, Long> used = new HashMap<>();
        if (!limited.isEmpty()) {
            couponRedemptionRepository.countByCouponIds(limited)
                    .forEach(row -> used.put(row.couponId(), row.totalCount()));
        }
        return coupons.stream()
                .map(coupon -> toDto(coupon, used.getOrDefault(coupon.getId(), 0L)))
                .toList();
    }

    private CouponDto toDto(Coupon coupon, long used) {
        return CouponDto.builder()
                .id(coupon.getId())
                .code(coupon.getCode())
                .title(coupon.getTitle())
                .description(coupon.getDescription())
                .audience(coupon.getAudience() != null ? coupon.getAudience() : CouponAudience.ALL_USERS)
                .inactivityDays(coupon.getInactivityDays())
                .forAllUsers(coupon.isForAllUsers())
                .eligibleUserIds(coupon.getEligibleUserIds() == null ? Collections.emptySet() : new LinkedHashSet<>(coupon.getEligibleUserIds()))
                .active(coupon.isActive())
                .startsAt(coupon.getStartsAt())
                .endsAt(coupon.getEndsAt())
                .discountKind(coupon.getDiscountKind())
                .value(coupon.getValue())
                .minSubtotal(coupon.getMinSubtotal())
                .maxDiscount(coupon.getMaxDiscount())
                .eligibleTypes(coupon.getEligibleTypes())
                .usageLimitGlobal(coupon.getUsageLimitGlobal())
                .usageLimitPerUser(coupon.getUsageLimitPerUser())
                .usageRemainingGlobal(remaining(coupon.getUsageLimitGlobal(), used))
                .build();
    }

    /** Active coupons with what is left of their limits, for one user; the counts come from one query. */
    public List<ActiveCouponDto> toActiveDtos(List<Coupon> coupons, User user) {
        List<UUID> limited = coupons.stream()
                .filter(coupon -> coupon.getUsageLimitGlobal() != null || coupon.getUsageLimitPerUser() != null)
                .map(Coupon::getId)
                .toList();
        Map<UUID, Usage> usage = new HashMap<>();
        if (!limited.isEmpty()) {
            couponRedemptionRepository.countUsageByCouponIds(limited, user.getId())
                    .forEach(row -> usage.put(row.couponId(),
                            new Usage(row.totalCount(), row.userCount())));
        }
        return coupons.stream()
                .map(coupon -> toActiveDto(coupon, usage.getOrDefault(coupon.getId(), Usage.NONE)))
                .toList();
    }

    private record Usage(long everyone, long user) {
        private static final Usage NONE = new Usage(0, 0);
    }

    private ActiveCouponDto toActiveDto(Coupon coupon, Usage usage) {
        return ActiveCouponDto.builder()
                .id(coupon.getId())
                .code(coupon.getCode())
                .title(coupon.getTitle())
                .description(coupon.getDescription())
                .audience(coupon.getAudience() != null ? coupon.getAudience() : CouponAudience.ALL_USERS)
                .inactivityDays(coupon.getInactivityDays())
                .forAllUsers(coupon.isForAllUsers())
                .active(coupon.isActive())
                .startsAt(coupon.getStartsAt())
                .endsAt(coupon.getEndsAt())
                .discountKind(coupon.getDiscountKind())
                .value(coupon.getValue())
                .minSubtotal(coupon.getMinSubtotal())
                .maxDiscount(coupon.getMaxDiscount())
                .eligibleTypes(coupon.getEligibleTypes())
                .usageLimitGlobal(coupon.getUsageLimitGlobal())
                .usageLimitPerUser(coupon.getUsageLimitPerUser())
                .usageRemainingGlobal(remaining(coupon.getUsageLimitGlobal(), usage.everyone()))
                .usageRemainingPerUser(remaining(coupon.getUsageLimitPerUser(), usage.user()))
                .build();
    }
}
