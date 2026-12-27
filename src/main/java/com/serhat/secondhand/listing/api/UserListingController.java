package com.serhat.secondhand.listing.api;

import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.listing.application.common.ListingQueryService;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingDto;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.user.application.UserBlockService;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Live listings on a user's public profile. */
@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
@Tag(name = "Listing Management", description = "General listing operations")
public class UserListingController {

    private final ListingQueryService listingQueryService;
    private final UserBlockService userBlockService;

    @GetMapping("/{user-id}/listings")
    public ResponseEntity<Page<ListingDto>> getListingsByUser(
            @PathVariable("user-id") Long userId,
            @PageableDefault(size = 10) Pageable pageable,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        if (currentUser != null) {
            ResultResponses.unwrap(userBlockService.checkProfileAccess(currentUser.id(), userId));
        }
        // Public profile: only listings that are live for buyers (no drafts, inactive or sold ones).
        return ResponseEntity.ok(listingQueryService.getMyListingsByStatus(
                userId, ListingStatus.ACTIVE, pageable.getPageNumber(), pageable.getPageSize()));
    }
}
