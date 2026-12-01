package com.serhat.secondhand.admin.api;

import com.serhat.secondhand.admin.application.AdminBroadcastService;
import com.serhat.secondhand.admin.dto.AdminBroadcastRequest;
import com.serhat.secondhand.admin.entity.AdminAccount;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/broadcasts")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Admin Broadcasts", description = "Zero-fan-out system announcements to all users")
public class AdminBroadcastController {

    private final AdminBroadcastService adminBroadcastService;

    @PostMapping
    @Operation(summary = "Send a system-wide broadcast notification with mandatory audit reason")
    public ResponseEntity<Void> sendBroadcast(
            @Valid @RequestBody AdminBroadcastRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        adminBroadcastService.sendSystemBroadcast(request, admin);
        return ResponseEntity.noContent().build();
    }
}
