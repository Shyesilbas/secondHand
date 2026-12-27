package com.serhat.secondhand.coupon.api;

import com.serhat.secondhand.coupon.application.CouponService;
import com.serhat.secondhand.coupon.dto.ActiveCouponDto;
import com.serhat.secondhand.coupon.dto.CouponParticipationDto;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/coupons")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Coupon Management", description = "Coupon operations")
public class CouponController {

    private final CouponService couponService;

    @GetMapping("/active")
    @Operation(summary = "Get active coupons", description = "List coupons available for checkout; excludes coupons you have already used at least once")
    public ResponseEntity<List<ActiveCouponDto>> active(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.info("API request to list active coupons for user: {}", currentUser.id());
        return ResponseEntity.ok(couponService.listActiveForUser(currentUser.id()));
    }

    @GetMapping("/redemptions")
    @Operation(summary = "My coupon usages", description = "Redemptions for the current user, with order references where present")
    public ResponseEntity<List<CouponParticipationDto>> myRedemptions(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.info("API request to list coupon participations for user: {}", currentUser.id());
        return ResponseEntity.ok(couponService.listParticipationsForUser(currentUser.id()));
    }
}
