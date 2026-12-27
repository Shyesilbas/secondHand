package com.serhat.secondhand.user.api;

import com.serhat.secondhand.user.application.UserBlockService;
import com.serhat.secondhand.user.domain.dto.BlockStatusDto;
import com.serhat.secondhand.user.domain.dto.BlockedUserDto;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import com.serhat.secondhand.user.domain.entity.User;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Blocking other users. */
@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
@Tag(name = "User Blocks", description = "Blocking other users")
public class UserBlockController {

    private final UserBlockService userBlockService;

    @GetMapping("/me/blocked-users")
    public ResponseEntity<List<BlockedUserDto>> getMyBlockedUsers(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(userBlockService.getBlockedUsers(currentUser.id()));
    }

    @PostMapping("/{user-id}/block")
    public ResponseEntity<BlockStatusDto> blockUser(@PathVariable("user-id") Long userId,
                                       @AuthenticationPrincipal AuthenticatedUser currentUser) {
        userBlockService.blockUser(currentUser.id(), userId);
        return ResponseEntity.ok(userBlockService.getBlockStatus(currentUser.id(), userId));
    }

    @DeleteMapping("/{user-id}/block")
    public ResponseEntity<BlockStatusDto> unblockUser(@PathVariable("user-id") Long userId,
                                         @AuthenticationPrincipal AuthenticatedUser currentUser) {
        userBlockService.unblockUser(currentUser.id(), userId);
        return ResponseEntity.ok(userBlockService.getBlockStatus(currentUser.id(), userId));
    }

    @GetMapping("/{user-id}/block-status")
    public ResponseEntity<BlockStatusDto> getBlockStatus(@PathVariable("user-id") Long userId,
                                            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(userBlockService.getBlockStatus(currentUser.id(), userId));
    }
}
