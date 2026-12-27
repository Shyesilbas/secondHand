package com.serhat.secondhand.listing.api;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.listing.util.ListingErrorCodes;
import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.core.security.PublicEndpoint;
import com.serhat.secondhand.listing.application.common.ListingCommandService;
import com.serhat.secondhand.listing.application.common.ListingFeePaymentService;
import com.serhat.secondhand.listing.application.common.ListingQueryService;
import com.serhat.secondhand.listing.application.query.ListingBestSellerService;
import com.serhat.secondhand.listing.application.query.ListingSearchService;
import com.serhat.secondhand.listing.application.query.ListingStatisticsService;
import com.serhat.secondhand.listing.domain.dto.request.listing.ListingFeePaymentRequest;
import com.serhat.secondhand.listing.domain.dto.request.UpdateBatchPriceRequest;
import com.serhat.secondhand.listing.domain.dto.request.UpdateBatchQuantityRequest;
import com.serhat.secondhand.listing.domain.dto.request.UpdateBatchStatusRequest;
import com.serhat.secondhand.listing.domain.dto.request.UpdatePriceRequest;
import com.serhat.secondhand.listing.domain.dto.request.UpdateQuantityRequest;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingBatchResult;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingDto;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingSelectionItem;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingFilterDto;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingStatisticsDto;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.payment.dto.ListingFeeQuoteDto;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;
import com.serhat.secondhand.listing.util.ListingBusinessConstants;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

@RestController
@RequestMapping("/api/v1/listings")
@RequiredArgsConstructor
@Slf4j
@Validated
@Tag(name = "Listing Management", description = "General listing operations")
public class ListingController {

    private final ListingQueryService listingQueryService;
    private final ListingSearchService listingSearchService;
    private final ListingStatisticsService listingStatisticsService;
    private final ListingBestSellerService listingBestSellerService;
    private final ListingCommandService listingCommandService;
    private final ListingFeePaymentService listingFeePaymentService;

    @PublicEndpoint
    @GetMapping("/{id}")
    public ResponseEntity<ListingDto> getListingById(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        Long userId = currentUser != null ? currentUser.id() : null;
        return listingQueryService.findByIdAsDto(id, userId, userId)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResultResponses.ok(Result.error(ListingErrorCodes.LISTING_NOT_FOUND)));
    }

    @PublicEndpoint
    @PostMapping("/bulks")
    @Operation(summary = "Get listings by IDs")
    public ResponseEntity<List<ListingDto>> getListingsByIds(
            @NotNull @Size(max = ListingBusinessConstants.MAX_BULK_LISTING_IDS) @RequestBody List<@NotNull UUID> ids,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        Long userId = currentUser != null ? currentUser.id() : null;
        return ResultResponses.ok(Result.success(listingQueryService.findByIds(ids, userId)));
    }

    @PublicEndpoint
    @PostMapping("/filter")
    public ResponseEntity<Page<ListingDto>> getListingsWithFilters(
            @Valid @RequestBody ListingFilterDto filters,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        filters.setPage(page != null ? page : (filters.getPage() != null ? filters.getPage() : 0));
        filters.setSize(size != null ? size : (filters.getSize() != null ? filters.getSize() : 10));
        Long userId = currentUser != null ? currentUser.id() : null;
        return ResultResponses.ok(Result.success(listingSearchService.filterByCategory(filters, userId)));
    }

    @PublicEndpoint
    @GetMapping("/search")
    public ResponseEntity<Page<ListingDto>> globalSearch(
            @RequestParam String query,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "8") @Min(1) @Max(100) int size,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        Long userId = currentUser != null ? currentUser.id() : null;
        return ResultResponses.ok(Result.success(listingSearchService.globalSearch(query, page, size, userId)));
    }

    @PublicEndpoint
    @GetMapping("/search/listing-no/{no}")
    public ResponseEntity<ListingDto> getListingByNo(
            @PathVariable String no,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        Long userId = currentUser != null ? currentUser.id() : null;
        return listingQueryService.findByListingNoAsDto(no, userId, userId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/my")
    public ResponseEntity<Page<ListingDto>> getMyListings(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) ListingType listingType,
            @RequestParam(required = false) String title,
            @RequestParam(required = false) ListingStatus status,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        Page<ListingDto> myListings = listingQueryService.getMyListings(
                currentUser.id(), page, size, status, listingType, title);
        return ResultResponses.ok(Result.success(myListings));
    }

    @PutMapping("/my/inactive/reactivate")
    public ResponseEntity<ListingBatchResult> reactivateAllInactive(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(listingCommandService.reactivateAllInactive(currentUser.id()));
    }

    @PutMapping("/my/active/deactivate")
    public ResponseEntity<ListingBatchResult> deactivateAllActive(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(listingCommandService.deactivateAllActive(currentUser.id()));
    }

    @GetMapping("/my/selection")
    public ResponseEntity<List<ListingSelectionItem>> getMyListingSelection(
            @RequestParam(required = false) ListingType listingType,
            @RequestParam(required = false) String title,
            @RequestParam(required = false) ListingStatus status,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(listingQueryService.getMyListingSelection(currentUser.id(), status, listingType, title));
    }

    @PutMapping("/{id}/publish")
    public ResponseEntity<Void> publishListing(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.noContent(listingCommandService.publish(id, currentUser.id()));
    }

    @PostMapping("/{id}/relist")
    public ResponseEntity<UUID> relistListing(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.created(listingCommandService.relist(id, currentUser.id()));
    }

    @PutMapping("/{id}/reactivate")
    public ResponseEntity<Void> reactivateListing(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.noContent(listingCommandService.reactivate(id, currentUser.id()));
    }

    @PutMapping("/{id}/deactivate")
    public ResponseEntity<Void> deactivateListing(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.noContent(listingCommandService.deactivate(id, currentUser.id()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteListing(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.noContent(listingCommandService.deleteListing(id, currentUser.id()));
    }

    @PublicEndpoint
    @GetMapping("/best-sellers")
    @Operation(summary = "Best-selling active listings across all categories")
    public ResponseEntity<List<ListingDto>> getBestSellers(
            @RequestParam(required = false) Integer size,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        Long userId = currentUser != null ? currentUser.id() : null;
        return ResultResponses.ok(Result.success(listingBestSellerService.getBestSellers(size, userId)));
    }

    @PublicEndpoint
    @GetMapping("/statistics")
    public ResponseEntity<ListingStatisticsDto> getListingStatistics() {
        return ResultResponses.ok(Result.success(listingStatisticsService.getGlobalListingStatistics()));
    }

    @PutMapping("/{id}/mark-sold")
    public ResponseEntity<Void> markListingAsSold(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.noContent(listingCommandService.markAsSold(id, currentUser.id()));
    }

    @PutMapping("/{id}/quantity")
    public ResponseEntity<Void> updateQuantity(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateQuantityRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses
                .noContent(listingCommandService.updateSingleQuantity(id, request.quantity(), currentUser.id()));
    }

    @PutMapping("/{id}/price")
    public ResponseEntity<Void> updatePrice(
            @PathVariable UUID id,
            @Valid @RequestBody UpdatePriceRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses
                .noContent(listingCommandService.updateSinglePrice(id, request.price(), currentUser.id()));
    }

    @PutMapping("/quantity/batch")
    public ResponseEntity<Void> updateBatchQuantity(
            @Valid @RequestBody UpdateBatchQuantityRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.noContent(listingCommandService.updateBatchQuantity(request.listingIds(),
                request.quantity(), currentUser.id()));
    }

    @PutMapping("/price/batch")
    public ResponseEntity<Void> updateBatchPrice(
            @Valid @RequestBody UpdateBatchPriceRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.noContent(
                listingCommandService.updateBatchPrice(request.listingIds(), request.price(), currentUser.id()));
    }

    @PutMapping("/status/batch")
    public ResponseEntity<Void> updateBatchStatus(
            @Valid @RequestBody UpdateBatchStatusRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.noContent(
                listingCommandService.updateBatchStatus(request.listingIds(), request.action(), currentUser.id()));
    }

    @PublicEndpoint
    @GetMapping("/status/{status}")
    public ResponseEntity<Page<ListingDto>> getListingsByStatus(
            @PathVariable ListingStatus status,
            @PageableDefault(size = 20) Pageable pageable) {
        return ResultResponses.ok(listingQueryService.findByStatusAsDto(status, pageable));
    }

    @PostMapping("/pay-fee")
    @Operation(summary = "Pay listing creation fee", description = "Processes payment for listing creation fee.")
    public ResponseEntity<UUID> payListingCreationFee(
            @Valid @RequestBody ListingFeePaymentRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.info("Processing listing fee payment for user ID {}", currentUser.id());
        return ResultResponses.created(listingFeePaymentService.payListingCreationFee(currentUser.id(), request));
    }

    @GetMapping("/fee-quote")
    @Operation(summary = "Get the listing fee and whether the caller's eWallet covers it")
    public ResponseEntity<ListingFeeQuoteDto> getListingFeeQuote(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(Result.success(listingFeePaymentService.getListingFeeQuote(currentUser.id())));
    }
}
