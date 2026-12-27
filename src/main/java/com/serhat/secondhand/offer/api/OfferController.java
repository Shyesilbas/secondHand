package com.serhat.secondhand.offer.api;

import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.offer.dto.CounterOfferRequest;
import com.serhat.secondhand.offer.dto.CreateOfferRequest;
import com.serhat.secondhand.offer.dto.OfferDto;
import com.serhat.secondhand.offer.application.OfferService;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/offers")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Offers", description = "Offer management operations")
public class OfferController {

    private final OfferService offerService;

    @PostMapping
    @Operation(summary = "Create offer", description = "Create a new offer for a listing")
    @ApiResponses(value = {
            @ApiResponse(responseCode = "200", description = "Offer created successfully"),
            @ApiResponse(responseCode = "400", description = "Invalid request"),
            @ApiResponse(responseCode = "401", description = "Unauthorized"),
            @ApiResponse(responseCode = "404", description = "Listing not found")
    })
    public ResponseEntity<OfferDto> create(@Valid @RequestBody CreateOfferRequest request,
                                    @AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.info("API request to create offer by userId: {} for listing: {}", currentUser.id(), request.getListingId());
        return ResultResponses.ok(offerService.create(currentUser.id(), request));
    }

    @GetMapping("/{offer-id}")
    @Operation(summary = "Get offer", description = "Get a single offer by id (buyer or seller only)")
    public ResponseEntity<OfferDto> getById(@PathVariable("offer-id") UUID offerId,
                                           @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(offerService.getByIdForUser(currentUser.id(), offerId));
    }

    @PostMapping("/{offer-id}/accept")
    @Operation(summary = "Accept offer", description = "Receiver accepts a pending offer")
    public ResponseEntity<OfferDto> accept(@PathVariable("offer-id") UUID offerId,
                                          @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(offerService.accept(currentUser.id(), offerId));
    }

    @PostMapping("/{offer-id}/reject")
    @Operation(summary = "Reject offer", description = "Receiver rejects a pending offer")
    public ResponseEntity<OfferDto> reject(@PathVariable("offer-id") UUID offerId,
                                          @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(offerService.reject(currentUser.id(), offerId));
    }

    @PostMapping("/{offer-id}/counter")
    @Operation(summary = "Counter offer", description = "Receiver counters a pending offer (creates a new offer record)")
    public ResponseEntity<OfferDto> counter(@PathVariable("offer-id") UUID offerId,
                                           @Valid @RequestBody CounterOfferRequest request,
                                           @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(offerService.counter(currentUser.id(), offerId, request));
    }
}

