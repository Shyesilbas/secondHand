package com.serhat.secondhand.user.api;

import com.serhat.secondhand.user.application.UserSettingsService;
import com.serhat.secondhand.user.domain.dto.UpdateUserSettingsRequest;
import com.serhat.secondhand.user.domain.dto.UserSettingsDto;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import com.serhat.secondhand.user.domain.entity.User;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Settings of the current user. */
@RestController
@RequestMapping("/api/v1/users/me/settings")
@RequiredArgsConstructor
@Tag(name = "User Settings", description = "Settings of the current user")
public class UserSettingsController {

    private final UserSettingsService userSettingsService;

    @GetMapping
    public ResponseEntity<UserSettingsDto> getMySettings(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(userSettingsService.getSettings(currentUser.id()));
    }

    @PatchMapping
    public ResponseEntity<UserSettingsDto> updateMySettings(
            @Valid @RequestBody UpdateUserSettingsRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(userSettingsService.updateSettings(currentUser.id(), request));
    }
}
