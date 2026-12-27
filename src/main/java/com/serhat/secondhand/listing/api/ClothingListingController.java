package com.serhat.secondhand.listing.api;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.core.security.PublicEndpoint;
import com.serhat.secondhand.listing.api.support.CategoryListingControllerSupport;
import com.serhat.secondhand.listing.application.clothing.ClothingListingService;
import com.serhat.secondhand.listing.domain.dto.request.clothing.ClothingCreateRequest;
import com.serhat.secondhand.listing.domain.dto.request.clothing.ClothingUpdateRequest;
import com.serhat.secondhand.listing.domain.dto.response.clothing.ClothingListingDto;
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
@RequestMapping("/api/v1/clothing")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Clothing Listings", description = "Clothing listing operations")
public class ClothingListingController {

    private final ClothingListingService clothingListingService;

    @PostMapping("/create-listing")
    @Operation(summary = "Create a new clothing listing")
    public ResponseEntity<Map<String, UUID>> createClothingListing(
            @Valid @RequestBody ClothingCreateRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {

        log.info("Request to create clothing listing by user: {}", currentUser.id());
        var result = clothingListingService.createClothingListing(request, currentUser.id());
        return CategoryListingControllerSupport.buildCreateResponse(result, "/api/v1/clothing");
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a clothing listing")
    public ResponseEntity<Void> updateClothingListing(
            @PathVariable UUID id,
            @Valid @RequestBody ClothingUpdateRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {

        log.info("Request to update clothing listing: {} by user: {}", id, currentUser.id());

        return ResultResponses.ok(clothingListingService.updateClothingListing(id, request, currentUser.id()));
    }

    @PublicEndpoint
    @GetMapping("/{id}")
    @Operation(summary = "Get clothing listing details")
    public ResponseEntity<ClothingListingDto> getClothingDetails(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        Long viewerId = currentUser != null ? currentUser.id() : null;
        ClothingListingDto clothing = clothingListingService.getClothingDetails(id, viewerId);
        return ResultResponses.ok(Result.success(clothing));
    }
}
