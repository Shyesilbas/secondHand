package com.serhat.secondhand.listing.api;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.core.security.PublicEndpoint;
import com.serhat.secondhand.listing.api.support.CategoryListingControllerSupport;
import com.serhat.secondhand.listing.application.electronics.ElectronicListingService;
import com.serhat.secondhand.listing.domain.dto.request.electronics.ElectronicCreateRequest;
import com.serhat.secondhand.listing.domain.dto.request.electronics.ElectronicUpdateRequest;
import com.serhat.secondhand.listing.domain.dto.response.electronics.ElectronicListingDto;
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
@RequestMapping("/api/v1/electronics")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Electronic Listings", description = "Electronic listing operations")
public class ElectronicListingController {

    private final ElectronicListingService electronicListingService;

    @PostMapping("/create-listing")
    @Operation(summary = "Create a new electronic listing")
    public ResponseEntity<Map<String, UUID>> createElectronicListings(
            @Valid @RequestBody ElectronicCreateRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {

        log.info("Creating electronic listing for user: {}", currentUser.id());
        var result = electronicListingService.createElectronicListing(request, currentUser.id());
        return CategoryListingControllerSupport.buildCreateResponse(result, "/api/v1/electronics");
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a electronic listing")
    public ResponseEntity<Void> updateElectronicListing(
            @PathVariable UUID id,
            @Valid @RequestBody ElectronicUpdateRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {

        log.info("Updating electronic listing: {} by user: {}", id, currentUser.id());

        return ResultResponses.ok(electronicListingService.updateElectronicListings(id, request, currentUser.id()));
    }

    @PublicEndpoint
    @GetMapping("/{id}")
    @Operation(summary = "Get electronic listing details")
    public ResponseEntity<ElectronicListingDto> getElectronicDetails(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        Long viewerId = currentUser != null ? currentUser.id() : null;
        ElectronicListingDto electronic = electronicListingService.getElectronicDetails(id, viewerId);
        return ResultResponses.ok(Result.success(electronic));
    }
}
