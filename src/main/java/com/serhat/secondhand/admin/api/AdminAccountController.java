package com.serhat.secondhand.admin.api;

import com.serhat.secondhand.admin.application.AdminAccountService;
import com.serhat.secondhand.admin.dto.AdminAccountStatusRequest;
import com.serhat.secondhand.admin.dto.AdminAvailabilityRequest;
import com.serhat.secondhand.admin.dto.AdminCreateAccountRequest;
import com.serhat.secondhand.admin.dto.AdminMonthlyStatDto;
import com.serhat.secondhand.admin.dto.AdminProfileDto;
import com.serhat.secondhand.admin.entity.AdminAccount;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/accounts")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Admin Accounts", description = "Manage isolated admin accounts, adminNo generation, and monthly task metrics")
public class AdminAccountController {

    private final AdminAccountService adminAccountService;

    @GetMapping
    @Operation(summary = "List all admin accounts with live task metrics")
    public ResponseEntity<List<AdminProfileDto>> listAccounts() {
        return ResponseEntity.ok(adminAccountService.listAccounts());
    }

    @PostMapping
    @Operation(summary = "Create a new admin account with auto-generated adminNo (ADM-YYYY-NNNN)")
    public ResponseEntity<AdminProfileDto> createAccount(
            @Valid @RequestBody AdminCreateAccountRequest request,
            @AuthenticationPrincipal AdminAccount creator) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(adminAccountService.createAccount(request, creator));
    }

    @PutMapping("/me/availability")
    @Operation(summary = "Set my availability (AVAILABLE pulls pooled tasks, ON_TASK stops new routing, AWAY returns unclaimed tasks)")
    public ResponseEntity<AdminProfileDto> updateMyAvailability(
            @Valid @RequestBody AdminAvailabilityRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.ok(adminAccountService.updateAvailability(admin.getId(), request.availability()));
    }

    @PutMapping("/{id}/status")
    @Operation(summary = "Activate or suspend an admin account")
    public ResponseEntity<AdminProfileDto> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody AdminAccountStatusRequest request,
            @AuthenticationPrincipal AdminAccount actor) {
        return ResponseEntity.ok(adminAccountService.updateStatus(id, request, actor));
    }

    @GetMapping("/{id}/monthly-stats")
    @Operation(summary = "Get 6-month closed task breakdown for an admin")
    public ResponseEntity<List<AdminMonthlyStatDto>> getMonthlyStats(@PathVariable Long id) {
        return ResponseEntity.ok(adminAccountService.getMonthlyClosedStats(id));
    }
}
