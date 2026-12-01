package com.serhat.secondhand.admin.api;

import com.serhat.secondhand.admin.application.AdminUserService;
import com.serhat.secondhand.admin.dto.AdminReasonRequest;
import com.serhat.secondhand.admin.dto.AdminUserDetailDto;
import com.serhat.secondhand.admin.dto.AdminUserSummaryDto;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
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

@RestController
@RequestMapping("/api/v1/admin/users")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Admin Users", description = "User moderation and session control for administrators")
public class AdminUserController {

    private final AdminUserService adminUserService;

    @GetMapping
    @Operation(summary = "List users with filters")
    public ResponseEntity<Page<AdminUserSummaryDto>> listUsers(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) AccountStatus status,
            @RequestParam(required = false) Boolean restricted,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(adminUserService.listUsers(query, status, restricted, page, size));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a user's hub view: standing, linked record counts and admin actions on them")
    public ResponseEntity<AdminUserDetailDto> getUser(@PathVariable Long id) {
        return ResponseEntity.ok(adminUserService.getUserDetail(id));
    }

    @PostMapping("/{id}/revoke-sessions")
    @Operation(summary = "Revoke all active sessions for a user with mandatory reason")
    public ResponseEntity<Void> revokeSessions(
            @PathVariable Long id,
            @Valid @RequestBody AdminReasonRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        adminUserService.revokeSessions(id, request.reason(), admin);
        return ResponseEntity.noContent().build();
    }
}
