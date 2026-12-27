package com.serhat.secondhand.admin.api;

import com.serhat.secondhand.admin.application.AdminAppealService;
import com.serhat.secondhand.admin.application.AdminComplaintService;
import com.serhat.secondhand.admin.dto.AdminAppealDecisionRequest;
import com.serhat.secondhand.admin.dto.AdminAppealSummaryDto;
import com.serhat.secondhand.admin.dto.AdminComplaintActionRequest;
import com.serhat.secondhand.admin.dto.AdminComplaintCaseDto;
import com.serhat.secondhand.admin.dto.AdminComplaintSummaryDto;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.complaint.AppealStatus;
import com.serhat.secondhand.complaint.ComplaintStatus;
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

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/moderation")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Admin Moderation", description = "Complaint overview and human-first appeal queue (2h Redis SLA before Aura AI fallback)")
public class AdminModerationController {

    private final AdminComplaintService adminComplaintService;
    private final AdminAppealService adminAppealService;

    @GetMapping("/complaints")
    @Operation(summary = "List complaints (status, party user and listing filters) with their task")
    public ResponseEntity<Page<AdminComplaintSummaryDto>> listComplaints(
            @RequestParam(required = false) ComplaintStatus status,
            @RequestParam(defaultValue = "false") boolean open,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) UUID listingId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        var filter = new AdminComplaintService.ComplaintFilter(status, open, userId, listingId);
        return ResponseEntity.ok(adminComplaintService.listComplaints(filter, page, size));
    }

    @GetMapping("/complaints/{complaintId}")
    @Operation(summary = "Get the full complaint case: parties, listing, reported message, evidence, AI verdict, appeal, tasks, sanction ladder, admin actions")
    public ResponseEntity<AdminComplaintCaseDto> getComplaintCase(@PathVariable String complaintId) {
        return ResponseEntity.ok(adminComplaintService.getComplaintCase(complaintId));
    }

    @PostMapping("/complaints/{complaintId}/apply-next-step")
    @Operation(summary = "Automatically apply the next sanction ladder step (or dismiss) for an open complaint")
    public ResponseEntity<AdminComplaintSummaryDto> applyNextStep(
            @PathVariable String complaintId,
            @Valid @RequestBody AdminComplaintActionRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.ok(adminComplaintService.applyNextStep(complaintId, request, admin));
    }

    @GetMapping("/appeals")
    @Operation(summary = "List appeals with AI fallback deadline (submittedAt + 2h)")
    public ResponseEntity<Page<AdminAppealSummaryDto>> listAppeals(
            @RequestParam(required = false) AppealStatus status,
            @RequestParam(required = false) Long userId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(adminAppealService.listAppeals(status, userId, page, size));
    }

    @PostMapping("/appeals/{complaintId}/decision")
    @Operation(summary = "Approve or reject a PENDING appeal and remove it from the Redis AI fallback queue")
    public ResponseEntity<AdminAppealSummaryDto> decideAppeal(
            @PathVariable String complaintId,
            @Valid @RequestBody AdminAppealDecisionRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.ok(adminAppealService.decideAppeal(complaintId, request, admin));
    }
}
