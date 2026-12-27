package com.serhat.secondhand.user.api;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.core.security.PublicEndpoint;
import com.serhat.secondhand.core.verification.VerificationService;
import com.serhat.secondhand.user.application.GreatSellerService;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.application.UserBlockService;
import com.serhat.secondhand.user.application.UserRestrictionService;
import com.serhat.secondhand.user.application.UserSanctionService;
import com.serhat.secondhand.user.domain.dto.GreatSellerPublicProfileDto;
import com.serhat.secondhand.user.domain.dto.GreatSellerStatusDto;
import com.serhat.secondhand.user.domain.dto.PublicUserProfileDto;
import com.serhat.secondhand.user.domain.dto.UpdatePhoneRequest;
import com.serhat.secondhand.user.domain.dto.UserDto;
import com.serhat.secondhand.user.domain.dto.VerificationRequest;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.dto.RestrictionStatusDto;
import com.serhat.secondhand.user.dto.UserSanctionDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * The user's account and public profile. Lists that belong to another module (reviews, offers, complaints, listings,
 * audit logs) are served under the same path by that module's own controller.
 */
@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "User Management", description = "User profile and verification operations")
public class UserController {

    private final UserService userService;
    private final VerificationService verificationService;
    private final GreatSellerService greatSellerService;
    private final UserRestrictionService userRestrictionService;
    private final UserSanctionService userSanctionService;
    private final UserBlockService userBlockService;

    @GetMapping("/me")
    public ResponseEntity<UserDto> getCurrentUser(Authentication authentication) {
        UserDto response = userService.getCurrentUserProfile(authentication);
        return ResponseEntity.ok(response);
    }

    @PublicEndpoint
    @GetMapping("/great-sellers")
    @Operation(summary = "Public list of Great Seller–eligible users (home discovery)")
    public ResponseEntity<List<GreatSellerPublicProfileDto>> listGreatSellerProfiles(@RequestParam(defaultValue = "16") int limit) {
        return ResultResponses.ok(Result.success(greatSellerService.listGreatSellerProfiles(limit)));
    }

    @PostMapping("/verification/send")
    public ResponseEntity<Void> sendVerificationCode(Authentication authentication) {
        log.info("Sending verification code request received");
        return ResultResponses.ok(verificationService.sendAccountVerificationCode(authentication));
    }

    @PostMapping("/verification/verify")
    public ResponseEntity<Void> verifyUser(
            @Valid @RequestBody VerificationRequest request,
            Authentication authentication) {
        log.info("Account verification request received");
        return ResultResponses.ok(verificationService.verifyUser(request, authentication));
    }

    @GetMapping("/me/restriction")
    public ResponseEntity<RestrictionStatusDto> getMyRestriction(
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(userRestrictionService.status(currentUser.id()));
    }

    @GetMapping("/me/sanctions")
    public ResponseEntity<List<UserSanctionDto>> getMySanctions(
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(userSanctionService.userHistory(currentUser.id()).stream()
                .map(UserSanctionService::toUserDto)
                .toList());
    }

    @PublicEndpoint
    @GetMapping("/{user-id}/great-seller-status")
    @Operation(summary = "Great Seller badge eligibility and progress")
    public ResponseEntity<GreatSellerStatusDto> getGreatSellerStatus(@PathVariable("user-id") Long userId) {
        return ResultResponses.ok(Result.success(greatSellerService.getStatus(userId)));
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<PublicUserProfileDto> getUserById(@PathVariable Long id, @AuthenticationPrincipal AuthenticatedUser currentUser) {
        ResultResponses.unwrap(userBlockService.checkNotBlockedBy(currentUser.id(), id));
        return ResultResponses.ok(userService.getPublicProfile(id));
    }

    @PutMapping("/phone")
    public ResponseEntity<String> updatePhone(
            @Valid @RequestBody UpdatePhoneRequest request,
            Authentication authentication) {
        log.info("Phone update request received");
        return ResultResponses.ok(userService.updatePhone(request, authentication));
    }

    @GetMapping("/search")
    public ResponseEntity<List<PublicUserProfileDto>> searchUsers(
            @RequestParam String query,
            @RequestParam(defaultValue = "10") int limit) {
        return ResultResponses.ok(Result.success(userService.searchUsers(query, limit)));
    }
}
