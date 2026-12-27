package com.serhat.secondhand.checkout.api;

import com.serhat.secondhand.checkout.application.CheckoutStockReservationService;
import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import com.serhat.secondhand.user.domain.entity.User;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/checkout")
@RequiredArgsConstructor
@Tag(name = "Checkout Reservation", description = "Endpoints for holding and releasing stock during checkout flow")
public class CheckoutReservationController {

    private final CheckoutStockReservationService stockReservationService;

    @PostMapping("/initiate")
    @Operation(summary = "Initiate checkout stock reservation", description = "Reserves user's cart items in Redis with 15-min TTL upon entering checkout")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Map<String, Object>> initiateReservation(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.info("User {} initiating checkout stock reservation", currentUser.id());
        Map<UUID, Integer> reserved = ResultResponses.unwrap(stockReservationService.reserveUserCartStock(currentUser.id()));
        long remainingTtl = stockReservationService.getRemainingTtlForUser(currentUser.id());
        return ResponseEntity.ok(Map.of(
                "reserved", reserved,
                "remainingTtlSeconds", remainingTtl
        ));
    }
}
