package com.serhat.secondhand.admin.api;

import com.serhat.secondhand.admin.application.AdminSanctionService;
import com.serhat.secondhand.admin.application.AdminSanctionService.SanctionFilter;
import com.serhat.secondhand.admin.dto.AdminSanctionDecisionRequest;
import com.serhat.secondhand.admin.dto.AdminSanctionDto;
import com.serhat.secondhand.admin.dto.AdminSanctionRecommendationDto;
import com.serhat.secondhand.admin.dto.AdminSanctionStatsDto;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import com.serhat.secondhand.user.domain.entity.enums.SanctionSource;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import org.springframework.data.domain.Page;
import com.serhat.secondhand.admin.dto.AdminSanctionLiftRequest;
import com.serhat.secondhand.admin.dto.AdminSanctionRequest;
import com.serhat.secondhand.admin.dto.AdminSanctionUpdateRequest;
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
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Admin Sanctions", description = "Restrictions and account blocks as records, with emails to the user")
public class AdminSanctionController {

    private final AdminSanctionService adminSanctionService;

    @GetMapping("/sanctions")
    @Operation(summary = "Search sanctions across users; pending approvals first")
    public ResponseEntity<Page<AdminSanctionDto>> search(
            @RequestParam(required = false) SanctionStatus status,
            @RequestParam(required = false) SanctionSource source,
            @RequestParam(required = false) SanctionReasonCategory reasonCategory,
            @RequestParam(required = false) Boolean accountBlock,
            @RequestParam(required = false) Boolean endingSoon,
            @RequestParam(required = false) Boolean policyDeviation,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(adminSanctionService.search(
                new SanctionFilter(status, source, reasonCategory, accountBlock, endingSoon, policyDeviation, q),
                page, size));
    }

    @GetMapping("/sanctions/stats")
    @Operation(summary = "Counters for the sanctions overview")
    public ResponseEntity<AdminSanctionStatsDto> stats() {
        return ResponseEntity.ok(adminSanctionService.stats());
    }

    @GetMapping("/users/{userId}/sanctions/recommendation")
    @Operation(summary = "Policy suggestion for a reason category, escalated by the user's recent sanctions")
    public ResponseEntity<AdminSanctionRecommendationDto> recommend(
            @PathVariable Long userId,
            @RequestParam SanctionReasonCategory reasonCategory) {
        return ResponseEntity.ok(adminSanctionService.recommend(userId, reasonCategory));
    }

    @PostMapping("/sanctions/{sanctionId}/approve")
    @Operation(summary = "Second admin approves a pending account block; it starts now")
    public ResponseEntity<AdminSanctionDto> approve(
            @PathVariable UUID sanctionId,
            @Valid @RequestBody AdminSanctionDecisionRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.ok(adminSanctionService.approve(sanctionId, request, admin));
    }

    @PostMapping("/sanctions/{sanctionId}/reject")
    @Operation(summary = "Reject a pending account block, or withdraw your own request")
    public ResponseEntity<AdminSanctionDto> reject(
            @PathVariable UUID sanctionId,
            @Valid @RequestBody AdminSanctionDecisionRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.ok(adminSanctionService.reject(sanctionId, request, admin));
    }

    @GetMapping("/users/{userId}/sanctions")
    @Operation(summary = "List a user's sanctions, newest first")
    public ResponseEntity<List<AdminSanctionDto>> list(@PathVariable Long userId) {
        return ResponseEntity.ok(adminSanctionService.history(userId));
    }

    @PostMapping("/users/{userId}/sanctions")
    @Operation(summary = "Apply a restriction or an account block; the user is emailed and notified")
    public ResponseEntity<AdminSanctionDto> apply(
            @PathVariable Long userId,
            @Valid @RequestBody AdminSanctionRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminSanctionService.apply(userId, request, admin));
    }

    @PatchMapping("/sanctions/{sanctionId}")
    @Operation(summary = "Move the end of a running sanction")
    public ResponseEntity<AdminSanctionDto> changeEnd(
            @PathVariable UUID sanctionId,
            @Valid @RequestBody AdminSanctionUpdateRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.ok(adminSanctionService.changeEnd(sanctionId, request, admin));
    }

    @PostMapping("/sanctions/{sanctionId}/lift")
    @Operation(summary = "Lift a running sanction; other running sanctions keep their own end")
    public ResponseEntity<AdminSanctionDto> lift(
            @PathVariable UUID sanctionId,
            @Valid @RequestBody AdminSanctionLiftRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.ok(adminSanctionService.lift(sanctionId, request, admin));
    }
}
