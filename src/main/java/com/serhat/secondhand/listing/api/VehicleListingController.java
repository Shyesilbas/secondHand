package com.serhat.secondhand.listing.api;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.listing.api.support.CategoryListingControllerSupport;
import com.serhat.secondhand.listing.application.vehicle.VehicleListingService;
import com.serhat.secondhand.listing.domain.dto.request.vehicle.VehicleCreateRequest;
import com.serhat.secondhand.listing.domain.dto.request.vehicle.VehicleUpdateRequest;
import com.serhat.secondhand.listing.domain.dto.response.vehicle.VehicleListingDto;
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
@RequestMapping("/api/v1/vehicles")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Vehicle Listings", description = "Vehicle listing CRUD operations and search")
public class VehicleListingController {

    private final VehicleListingService vehicleListingService;

    @PostMapping("/create-listing")
    @Operation(summary = "Create a new vehicle listing")
    public ResponseEntity<Map<String, UUID>> createVehicleListing(
            @Valid @RequestBody VehicleCreateRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {

        log.info("Creating vehicle listing for user: {}", currentUser.id());
        var result = vehicleListingService.createVehicleListing(request, currentUser.id());
        return CategoryListingControllerSupport.buildCreateResponse(result, "/api/v1/vehicles");
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a vehicle listing")
    public ResponseEntity<Void> updateVehicleListing(
            @PathVariable UUID id,
            @Valid @RequestBody VehicleUpdateRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {

        log.info("Updating vehicle listing: {} by user: {}", id, currentUser.id());

        return ResultResponses.ok(vehicleListingService.updateVehicleListing(id, request, currentUser.id()));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get vehicle listing details")
    public ResponseEntity<VehicleListingDto> getVehicleDetails(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        Long viewerId = currentUser != null ? currentUser.id() : null;
        VehicleListingDto vehicle = vehicleListingService.getVehicleDetails(id, viewerId);
        return ResultResponses.ok(Result.success(vehicle));
    }
}
