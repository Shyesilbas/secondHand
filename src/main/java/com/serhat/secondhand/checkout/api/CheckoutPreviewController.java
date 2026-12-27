package com.serhat.secondhand.checkout.api;

import com.serhat.secondhand.checkout.application.CheckoutPreviewService;
import com.serhat.secondhand.coupon.dto.CouponPreviewRequest;
import com.serhat.secondhand.pricing.dto.PricingResultDto;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/coupons")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Coupon Management", description = "Coupon and pricing preview operations")
public class CheckoutPreviewController {

    private final CheckoutPreviewService checkoutPreviewService;

    @PostMapping("/preview")
    @Operation(summary = "Preview pricing with coupon", description = "Calculate total price with cart items, accepted offers and potential coupon codes")
    public ResponseEntity<PricingResultDto> preview(
            @Valid @RequestBody CouponPreviewRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.info("API request to preview pricing for user: {}", currentUser.id());
        PricingResultDto pricing = checkoutPreviewService.previewPricing(currentUser.id(), request);
        return ResponseEntity.ok(pricing);
    }
}
