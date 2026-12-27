package com.serhat.secondhand.listing.api;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.result.ResultResponses;

import com.serhat.secondhand.core.security.PublicEndpoint;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.listing.application.common.ListingSocialProofService;
import com.serhat.secondhand.listing.application.common.ListingViewService;
import com.serhat.secondhand.listing.domain.dto.request.TrackViewRequest;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingSocialProofDto;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import com.serhat.secondhand.user.domain.entity.User;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/listings")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Listing View Tracking", description = "Track and retrieve listing view statistics")
public class ListingViewController {

    private final ListingViewService listingViewService;
    private final AuditLogService auditLogService;
    private final ListingSocialProofService socialProofService;

    @PublicEndpoint
    @PostMapping("/{id}/view")
    @Operation(summary = "Track a listing view", description = "Public endpoint to track when a listing is viewed. Supports both authenticated and anonymous users.")
    public ResponseEntity<Void> trackView(
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) TrackViewRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            HttpServletRequest httpRequest) {

        String sessionId = request != null ? request.getSessionId() : null;
        // The request header, not the body: the body field is client-controlled and was stored verbatim.
        String userAgent = httpRequest.getHeader("User-Agent");
        String ipAddress = auditLogService.getClientIpAddress(httpRequest);
        Long userId = (currentUser != null) ? currentUser.id() : null;

        listingViewService.trackView(id, userId, sessionId, ipAddress, userAgent);

        return ResultResponses.ok(Result.success());
    }

    @PublicEndpoint
    @GetMapping("/{id}/social-proof")
    @Operation(summary = "Get unified social proof metrics", description = "Get active viewers in 24h, distinct users with listing in cart, and favorite count")
    public ResponseEntity<ListingSocialProofDto> getSocialProof(@PathVariable UUID id) {
        var socialProof = socialProofService.getSocialProof(id);
        return ResultResponses.ok(Result.success(socialProof));
    }
}