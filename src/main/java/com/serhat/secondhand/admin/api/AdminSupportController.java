package com.serhat.secondhand.admin.api;

import com.serhat.secondhand.admin.application.AdminSupportService;
import com.serhat.secondhand.admin.dto.AdminSupportRequestDetailDto;
import com.serhat.secondhand.admin.dto.AdminSupportRequestSummaryDto;
import com.serhat.secondhand.admin.dto.AdminSupportResolveRequest;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.support.entity.SupportCategory;
import com.serhat.secondhand.support.entity.SupportRequestStatus;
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
@RequestMapping("/api/v1/admin/support-requests")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Admin Support Requests", description = "Help requests raised by users from orders and payment records")
public class AdminSupportController {

    private final AdminSupportService adminSupportService;

    @GetMapping
    @Operation(summary = "List help requests (status, category, user, order and free-text filters)")
    public ResponseEntity<Page<AdminSupportRequestSummaryDto>> list(
            @RequestParam(required = false) SupportRequestStatus status,
            @RequestParam(defaultValue = "false") boolean open,
            @RequestParam(required = false) SupportCategory category,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) Long orderId,
            @RequestParam(required = false) String query,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        var filter = new AdminSupportService.SupportFilter(status, open, category, userId, orderId, query);
        return ResponseEntity.ok(adminSupportService.list(filter, page, size));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a help request with selected order lines, order, payment record and requester")
    public ResponseEntity<AdminSupportRequestDetailDto> detail(@PathVariable Long id) {
        return ResponseEntity.ok(adminSupportService.getDetail(id));
    }

    @PostMapping("/{id}/resolve")
    @Operation(summary = "Answer and close a help request (closes its task and notifies the user)")
    public ResponseEntity<AdminSupportRequestDetailDto> resolve(
            @PathVariable Long id,
            @Valid @RequestBody AdminSupportResolveRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.ok(adminSupportService.resolve(id, request.response(), admin));
    }
}
