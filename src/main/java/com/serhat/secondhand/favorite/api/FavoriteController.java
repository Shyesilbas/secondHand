package com.serhat.secondhand.favorite.api;

import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.favorite.application.FavoriteService;
import com.serhat.secondhand.favorite.config.FavoriteApiConfig;
import com.serhat.secondhand.favorite.domain.dto.FavoriteDto;
import com.serhat.secondhand.favorite.domain.dto.FavoriteRequest;
import com.serhat.secondhand.favorite.domain.dto.FavoriteStatsDto;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/favorites")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Favorites", description = "Favorite listings management")
@Validated
public class FavoriteController {
    
    private final FavoriteService favoriteService;
    private final FavoriteApiConfig favoriteApiConfig;
    
    @PostMapping
    @Operation(summary = "Add listing to favorites", description = "Add a listing to the current user's favorites")
    @ApiResponse(responseCode = "200", description = "Listing added to favorites successfully")
    @ApiResponse(responseCode = "400", description = "Invalid request")
    @ApiResponse(responseCode = "409", description = "Listing already in favorites")
    @ApiResponse(responseCode = "404", description = "Listing not found")
    public ResponseEntity<FavoriteDto> addToFavorites(
            @Valid @RequestBody FavoriteRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(favoriteService.addToFavorites(currentUser.id(), request.getListingId()));
    }
    
    @DeleteMapping("/{listing-id}")
    @Operation(summary = "Remove listing from favorites", description = "Remove a listing from the current user's favorites")
    @ApiResponse(responseCode = "204", description = "Listing removed from favorites successfully")
    @ApiResponse(responseCode = "400", description = "Listing not in favorites")
    public ResponseEntity<Void> removeFromFavorites(
            @PathVariable("listing-id") UUID listingId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.noContent(favoriteService.removeFromFavorites(currentUser.id(), listingId));
    }
    
    @PostMapping("/toggle")
    @Operation(summary = "Toggle favorite status", description = "Add to favorites if not exists, remove if exists")
    @ApiResponse(responseCode = "200", description = "Favorite status toggled successfully")
    public ResponseEntity<FavoriteStatsDto> toggleFavorite(
            @Valid @RequestBody FavoriteRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(favoriteService.toggleFavorite(currentUser.id(), request.getListingId()));
    }
    
    @GetMapping
    @Operation(summary = "Get user's favorites", description = "Get current user's favorite listings with pagination")
    @ApiResponse(responseCode = "200", description = "Favorites retrieved successfully")
    public ResponseEntity<Page<FavoriteDto>> getUserFavorites(
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        int resolvedPage = page == null || page < 0 ? 0 : page;
        int resolvedSize = favoriteApiConfig.resolveUserFavoritesSize(size);
        Pageable pageable = PageRequest.of(resolvedPage, resolvedSize);
        return ResultResponses.ok(favoriteService.getUserFavorites(currentUser.id(), pageable));
    }

    @GetMapping("/check/{listing-id}")
    @Operation(summary = "Check if listing is favorited", description = "Check if current user has favorited a specific listing")
    @ApiResponse(responseCode = "200", description = "Check completed successfully")
    public ResponseEntity<Boolean> isFavorited(
            @PathVariable("listing-id") UUID listingId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(favoriteService.isFavorited(currentUser.id(), listingId));
    }
}
