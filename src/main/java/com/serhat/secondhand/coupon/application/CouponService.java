package com.serhat.secondhand.coupon.application;

import com.serhat.secondhand.listing.util.DiscountEligibility;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.coupon.dto.*;
import com.serhat.secondhand.coupon.entity.Coupon;
import com.serhat.secondhand.coupon.entity.CouponAudience;
import com.serhat.secondhand.coupon.entity.CouponRedemption;
import com.serhat.secondhand.coupon.mapper.CouponMapper;
import com.serhat.secondhand.coupon.repository.CouponRedemptionRepository;
import com.serhat.secondhand.coupon.repository.CouponRepository;
import com.serhat.secondhand.coupon.util.CouponErrorCodes;
import com.serhat.secondhand.coupon.validator.CouponValidator;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDateTime;
import java.util.*;
import java.math.BigDecimal;

@Service
@Transactional
@Slf4j
public class CouponService {

    private final CouponRepository couponRepository;
    private final CouponRedemptionRepository couponRedemptionRepository;
    private final CouponMapper couponMapper;
    private final CouponValidator couponValidator;
    private final UserService userService;
    private final UserRepository userRepository;
    private final CouponRedisLimiterService couponRedisLimiterService;

    public CouponService(
            CouponRepository couponRepository,
            CouponRedemptionRepository couponRedemptionRepository,
            CouponMapper couponMapper,
            CouponValidator couponValidator,
            UserService userService,
            UserRepository userRepository,
            CouponRedisLimiterService couponRedisLimiterService) {
        this.couponRepository = couponRepository;
        this.couponRedemptionRepository = couponRedemptionRepository;
        this.couponMapper = couponMapper;
        this.couponValidator = couponValidator;
        this.userService = userService;
        this.userRepository = userRepository;
        this.couponRedisLimiterService = couponRedisLimiterService;
    }

    @Transactional(readOnly = true)
    public Optional<Coupon> findByCodeIgnoreCase(String code) {
        return couponRepository.findByCodeIgnoreCase(code);
    }

    public Result<CouponDto> create(CreateCouponRequest request) {
        Coupon coupon = couponMapper.fromCreateRequest(request);
        coupon.setCode(normalizeCode(coupon.getCode()));
        normalizeCouponAudience(coupon);

        Result<Set<ListingType>> normalizeResult = normalizeEligibleTypes(coupon.getEligibleTypes());
        if (normalizeResult.isError()) {
            return normalizeResult.propagateError();
        }
        coupon.setEligibleTypes(normalizeResult.getData());

        Result<Void> validationResult = couponValidator.validateForCreateOrUpdate(coupon);
        if (validationResult.isError()) {
            return validationResult.propagateError();
        }

        return Result.success(couponMapper.toDto(couponRepository.save(coupon)));
    }

    public Result<CouponDto> update(UUID id, UpdateCouponRequest request) {
        return couponRepository.findById(id)
                .map(coupon -> performUpdate(coupon, request))
                .orElseGet(() -> Result.error(CouponErrorCodes.COUPON_NOT_FOUND));
    }
    
    private Result<CouponDto> performUpdate(Coupon coupon, UpdateCouponRequest request) {
        couponMapper.applyUpdate(coupon, request);
        normalizeCouponAudience(coupon);
        Result<Set<ListingType>> normalizeResult = normalizeEligibleTypes(coupon.getEligibleTypes());
        if (normalizeResult.isError()) {
            return normalizeResult.propagateError();
        }

        coupon.setEligibleTypes(normalizeResult.getData());
        Result<Void> validationResult = couponValidator.validateForCreateOrUpdate(coupon);
        if (validationResult.isError()) {
            return validationResult.propagateError();
        }

        return Result.success(couponMapper.toDto(couponRepository.save(coupon)));
    }

    public Result<Void> redeem(String code, Long userId, Order order, BigDecimal discountAmount) {
        if (code == null || code.isBlank()) return Result.success();

        var userResult = userService.findById(userId);
        if (userResult.isError()) return userResult.propagateError();

        return couponRepository.findByCodeIgnoreCaseForUpdate(normalizeCode(code))
                .<Result<Void>>map(coupon -> {
                    // 1. Atomic Redis Limiter Pre-Check
                    long ttlSeconds = 86400 * 30; // 30 days default
                    int limitAcquire = couponRedisLimiterService.acquireCouponUsage(
                            coupon.getCode(),
                            userId,
                            coupon.getUsageLimitGlobal(),
                            coupon.getUsageLimitPerUser(),
                            ttlSeconds
                    );

                    if (limitAcquire == -1) {
                        return Result.error(CouponErrorCodes.COUPON_USAGE_LIMIT_REACHED);
                    } else if (limitAcquire == -2) {
                        return Result.error(CouponErrorCodes.COUPON_USAGE_LIMIT_REACHED);
                    }
                    if (limitAcquire > 0) {
                        releaseUsageUnlessCommitted(coupon.getCode(), userId);
                    }

                    // 2. Standard Domain Validation
                    Result<Void> usableResult = couponValidator.validateUsable(coupon, userResult.getData());
                    if (usableResult.isError()) {
                        return usableResult.propagateError();
                    }

                    CouponRedemption redemption = CouponRedemption.builder()
                            .coupon(coupon)
                            .user(userResult.getData())
                            .order(order)
                            .discountAmount(discountAmount != null ? discountAmount : BigDecimal.ZERO)
                            .build();
                    couponRedemptionRepository.save(redemption);
                    return Result.success();
                })
                .orElseGet(() -> Result.error(CouponErrorCodes.COUPON_NOT_FOUND));
    }

    /**
     * The Redis counter is incremented before the redemption row is written. If this transaction
     * (the checkout) does not commit, for example a failed validation or a later checkout step,
     * the usage is given back so the counter does not drift above the real redemptions.
     */
    private void releaseUsageUnlessCommitted(String couponCode, Long userId) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != STATUS_COMMITTED) {
                    couponRedisLimiterService.releaseCouponUsage(couponCode, userId);
                }
            }
        });
    }

    @Transactional(readOnly = true)
    public List<ActiveCouponDto> listActiveForUser(Long userId) {
        var userResult = userService.findById(userId);
        if (userResult.isError()) return List.of();

        User user = userResult.getData();
        // A coupon stays listed while the user still has uses left; it moves to "used" only when a limit is exhausted.
        List<Coupon> eligible = couponRepository.findActiveNow(LocalDateTime.now())
                .stream()
                .filter(c -> couponValidator.validateUserEligible(c, user).isSuccess())
                .toList();
        return couponMapper.toActiveDtos(eligible, user)
                .stream()
                .filter(d -> d.getUsageRemainingPerUser() == null || d.getUsageRemainingPerUser() > 0)
                .filter(d -> d.getUsageRemainingGlobal() == null || d.getUsageRemainingGlobal() > 0)
                .toList();
    }

    /** Redemptions for this user with order link (may be null if order absent). */
    @Transactional(readOnly = true)
    public List<CouponParticipationDto> listParticipationsForUser(Long userId) {
        var userResult = userService.findById(userId);
        if (userResult.isError()) return List.of();
        return couponRedemptionRepository.findByUser_IdWithCouponAndOrderOrderByRedeemedAtDesc(userId).stream()
                .map(this::toParticipationDto)
                .toList();
    }

    private CouponParticipationDto toParticipationDto(CouponRedemption r) {
        Coupon coupon = r.getCoupon();
        Order order = r.getOrder();
        return CouponParticipationDto.builder()
                .redemptionId(r.getId())
                .couponId(coupon.getId())
                .couponCode(coupon.getCode())
                .couponTitle(coupon.getTitle())
                .couponDescription(coupon.getDescription())
                .redeemedAt(r.getRedeemedAt())
                .discountAmount(r.getDiscountAmount())
                .orderId(order != null ? order.getId() : null)
                .orderNumber(order != null ? order.getOrderNumber() : null)
                .build();
    }

    @Transactional(readOnly = true)
    public List<CouponDto> listAll() {
        return couponMapper.toDtos(couponRepository.findAll());
    }

    @Transactional(readOnly = true)
    public Result<CouponAudienceStatsDto> audienceStats(CouponAudience audience) {
        return audienceStats(audience, null);
    }

    @Transactional(readOnly = true)
    public Result<CouponAudienceStatsDto> audienceStats(CouponAudience audience, Integer inactivityDays) {
        if (audience == null) {
            return Result.error(CouponErrorCodes.COUPON_NOT_APPLICABLE);
        }
        int effectiveDays = (inactivityDays != null && inactivityDays >= 1 && inactivityDays <= 3650)
                ? inactivityDays
                : 30;
        LocalDateTime cutoff = LocalDateTime.now().minusDays(effectiveDays);
        long count = switch (audience) {
            case ALL_USERS -> userRepository.count();
            case USER_ID_LIST -> 0L;
            case NEVER_ORDERED_FIRST_ORDER -> userRepository.countUsersNeverCompletedPaidOrder();
            case NO_ORDER_IN_LAST_DAYS -> userRepository.countUsersWithNoCompletedPaidOrderSince(cutoff);
            case RETURNING_DORMANT_BUYERS -> userRepository.countReturningDormantBuyersSince(cutoff);
            case VERIFIED_USERS_ONLY -> userRepository.countByAccountVerifiedTrue();
        };
        return Result.success(CouponAudienceStatsDto.builder()
                .audience(audience)
                .eligibleUserCount(count)
                .build());
    }

    private void normalizeCouponAudience(Coupon coupon) {
        if (coupon.getEligibleUserIds() == null) {
            coupon.setEligibleUserIds(new LinkedHashSet<>());
        }

        CouponAudience audience = coupon.getAudience();
        if (audience == null) {
            audience = coupon.isForAllUsers() ? CouponAudience.ALL_USERS : CouponAudience.USER_ID_LIST;
            coupon.setAudience(audience);
        }

        switch (audience) {
            case ALL_USERS -> {
                coupon.setForAllUsers(true);
                coupon.getEligibleUserIds().clear();
                coupon.setInactivityDays(null);
            }
            case USER_ID_LIST -> {
                coupon.setForAllUsers(false);
                coupon.setInactivityDays(null);
            }
            case NEVER_ORDERED_FIRST_ORDER, VERIFIED_USERS_ONLY -> {
                coupon.setForAllUsers(false);
                coupon.getEligibleUserIds().clear();
                coupon.setInactivityDays(null);
            }
            case NO_ORDER_IN_LAST_DAYS, RETURNING_DORMANT_BUYERS -> {
                coupon.setForAllUsers(false);
                coupon.getEligibleUserIds().clear();
            }
        }
    }

    private String normalizeCode(String code) {
        return code == null ? null : code.trim().toUpperCase();
    }

    private Result<Set<ListingType>> normalizeEligibleTypes(Set<ListingType> types) {
        if (types == null || types.isEmpty()) {
            return Result.success(defaultEligibleTypes());
        }
        if (DiscountEligibility.containsNonDiscountable(types)) {
            return Result.error(CouponErrorCodes.COUPON_NOT_APPLICABLE);
        }
        return Result.success(types);
    }

    private Set<ListingType> defaultEligibleTypes() {
        return DiscountEligibility.discountableTypes();
    }
}
