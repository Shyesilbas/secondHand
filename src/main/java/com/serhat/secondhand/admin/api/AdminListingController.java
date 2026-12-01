package com.serhat.secondhand.admin.api;

import com.serhat.secondhand.admin.application.AdminListingService;
import com.serhat.secondhand.admin.dto.AdminListingSummaryDto;
import com.serhat.secondhand.admin.dto.AdminReasonRequest;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/listings")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Admin Listings", description = "Listing moderation for administrators")
public class AdminListingController {

    private final AdminListingService adminListingService;

    @GetMapping
    @Operation(summary = "List listings with filters (text, status, type, seller) and complaint counts")
    public ResponseEntity<Page<AdminListingSummaryDto>> listListings(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) ListingStatus status,
            @RequestParam(required = false) ListingType type,
            @RequestParam(required = false) Long sellerId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(adminListingService.listListings(query, status, type, sellerId, page, size));
    }

    @PutMapping("/{id}/deactivate")
    @Operation(summary = "Deactivate a listing with mandatory reason")
    public ResponseEntity<AdminListingSummaryDto> deactivateListing(
            @PathVariable UUID id,
            @Valid @RequestBody AdminReasonRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.ok(adminListingService.deactivateListing(id, request.reason(), admin));
    }
}
