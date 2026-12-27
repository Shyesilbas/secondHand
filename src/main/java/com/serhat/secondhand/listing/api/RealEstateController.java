package com.serhat.secondhand.listing.api;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.result.ResultResponses;

import com.serhat.secondhand.core.security.PublicEndpoint;
import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.listing.api.support.CategoryListingControllerSupport;
import com.serhat.secondhand.listing.domain.dto.request.realestate.RealEstateCreateRequest;
import com.serhat.secondhand.listing.domain.dto.request.realestate.RealEstateUpdateRequest;
import com.serhat.secondhand.listing.domain.dto.response.realestate.RealEstateListingDto;
import com.serhat.secondhand.listing.application.realestate.RealEstateListingService;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/real-estates")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Real Estate Listings", description = "Real estate listing operations")
public class RealEstateController {

    private final RealEstateListingService realEstateListingService;

    @PostMapping("/create-listing")
    @Operation(summary = "Create a new real estate listing")
    public ResponseEntity<Map<String, UUID>> createRealEstateListing(
            @Valid @RequestBody RealEstateCreateRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {

        log.info("Request to create real estate listing by user: {}", currentUser.id());
        var result = realEstateListingService.createRealEstateListing(request, currentUser.id());
        return CategoryListingControllerSupport.buildCreateResponse(result, "/api/v1/real-estates");
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a real estate listing")
    public ResponseEntity<Void> updateRealEstateListing(
            @PathVariable UUID id,
            @Valid @RequestBody RealEstateUpdateRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {

        log.info("Request to update real estate listing: {} by user: {}", id, currentUser.id());

        return ResultResponses.ok(realEstateListingService.updateRealEstateListing(id, request, currentUser.id()));
    }

    @PublicEndpoint
    @GetMapping("/{id}")
    @Operation(summary = "Get real estate listing details")
    public ResponseEntity<RealEstateListingDto> getRealEstateDetails(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        Long viewerId = currentUser != null ? currentUser.id() : null;
        RealEstateListingDto realEstateListingDto = realEstateListingService.getRealEstateDetails(id, viewerId);
        return ResultResponses.ok(Result.success(realEstateListingDto));
    }
}