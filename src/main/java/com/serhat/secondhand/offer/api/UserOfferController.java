package com.serhat.secondhand.offer.api;

import com.serhat.secondhand.offer.application.OfferService;
import com.serhat.secondhand.offer.dto.OfferDto;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Offers the current user made or received. */
@RestController
@RequestMapping("/api/v1/users/me/offers")
@RequiredArgsConstructor
@Tag(name = "Offers", description = "Offer management operations")
public class UserOfferController {

    private final OfferService offerService;

    @GetMapping("/made")
    public ResponseEntity<Page<OfferDto>> getMyOffersMade(
            @PageableDefault(size = 5, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(offerService.listMade(currentUser.id(), pageable));
    }

    @GetMapping("/received")
    public ResponseEntity<Page<OfferDto>> getMyOffersReceived(
            @PageableDefault(size = 5, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(offerService.listReceived(currentUser.id(), pageable));
    }
}
