package com.serhat.secondhand.user.api;

import jakarta.validation.Valid;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import com.serhat.secondhand.user.application.MembershipService;
import com.serhat.secondhand.user.dto.MembershipQuoteDto;
import com.serhat.secondhand.user.dto.MembershipStatusDto;
import com.serhat.secondhand.user.dto.MembershipUpgradeRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/memberships")
@RequiredArgsConstructor
public class MembershipController {

    private final MembershipService membershipService;

    @GetMapping("/status")
    public ResponseEntity<MembershipStatusDto> getStatus(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(Result.success(membershipService.getStatus(currentUser.id())));
    }

    @GetMapping("/quote")
    public ResponseEntity<MembershipQuoteDto> getUpgradeQuote(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(Result.success(membershipService.getUpgradeQuote(currentUser.id())));
    }

    @PostMapping("/upgrade")
    public ResponseEntity<MembershipStatusDto> upgradeToPremium(@AuthenticationPrincipal AuthenticatedUser currentUser, @Valid @RequestBody MembershipUpgradeRequest request) {
        return ResultResponses.ok(Result.success(membershipService.upgradeToPremium(currentUser.id(), request)));
    }

    @PostMapping("/cancel")
    public ResponseEntity<MembershipStatusDto> cancelSubscription(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(Result.success(membershipService.cancelSubscription(currentUser.id())));
    }

    @PostMapping("/toggle-auto-renew")
    public ResponseEntity<MembershipStatusDto> toggleAutoRenew(@AuthenticationPrincipal AuthenticatedUser currentUser, @RequestParam boolean autoRenew) {
        return ResultResponses.ok(Result.success(membershipService.toggleAutoRenew(currentUser.id(), autoRenew)));
    }
}
