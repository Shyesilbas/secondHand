package com.serhat.secondhand.listing.api;

import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.core.security.PublicEndpoint;
import com.serhat.secondhand.listing.application.vehicle.VehicleCatalogService;
import com.serhat.secondhand.listing.domain.dto.response.attribute.AttributeDefinitionDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/** Attribute definitions of a vehicle type for the listing form and detail page. */
@RestController
@RequestMapping("/api/v1/catalog/vehicle")
@RequiredArgsConstructor
@PublicEndpoint
@Tag(name = "Vehicle Catalog", description = "Attribute definitions of vehicle types")
public class VehicleCatalogController {

    private final VehicleCatalogService vehicleCatalogService;

    @GetMapping("/attributes")
    @Operation(summary = "Attribute definitions of a vehicle type")
    public ResponseEntity<List<AttributeDefinitionDto>> attributes(@RequestParam UUID typeId) {
        return ResultResponses.ok(vehicleCatalogService.attributes(typeId));
    }
}
