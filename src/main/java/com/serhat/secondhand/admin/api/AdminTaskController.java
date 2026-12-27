package com.serhat.secondhand.admin.api;

import com.serhat.secondhand.admin.application.AdminTaskCreationService;
import com.serhat.secondhand.admin.application.AdminTaskQueryService;
import com.serhat.secondhand.admin.application.AdminTaskService;
import com.serhat.secondhand.admin.dto.AdminAssignTaskRequest;
import com.serhat.secondhand.admin.dto.AdminCloseTaskRequest;
import com.serhat.secondhand.admin.dto.AdminCreateTaskRequest;
import com.serhat.secondhand.admin.dto.AdminTaskDto;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.entity.AdminTaskStatus;
import com.serhat.secondhand.admin.entity.AdminTaskType;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/tasks")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Admin Tasks", description = "Admin task queue (auto-routing, claim, reassign, close)")
public class AdminTaskController {

    private final AdminTaskService adminTaskService;
    private final AdminTaskQueryService adminTaskQueryService;
    private final AdminTaskCreationService adminTaskCreationService;

    @GetMapping
    @Operation(summary = "List admin tasks (status, type, mine, unassigned, assignee and referenced record filters)")
    public ResponseEntity<Page<AdminTaskDto>> listTasks(
            @RequestParam(required = false) AdminTaskStatus status,
            @RequestParam(defaultValue = "false") boolean open,
            @RequestParam(required = false) AdminTaskType taskType,
            @RequestParam(defaultValue = "false") boolean mineOnly,
            @RequestParam(defaultValue = "false") boolean unassignedOnly,
            @RequestParam(required = false) Long assignedAdminId,
            @RequestParam(required = false) String referenceType,
            @RequestParam(required = false) String referenceId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal AdminAccount admin) {
        var filter = new AdminTaskQueryService.TaskFilter(
                status, open, taskType, mineOnly, unassignedOnly, assignedAdminId, referenceType, referenceId);
        return ResponseEntity.ok(adminTaskQueryService.listTasks(filter, admin.getId(), page, size));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get one task with its referenced record summary")
    public ResponseEntity<AdminTaskDto> getTask(@PathVariable Long id) {
        return ResponseEntity.ok(adminTaskQueryService.getTask(id));
    }

    @PostMapping
    @Operation(summary = "Create a manual admin task (routed to an available admin when possible)")
    public ResponseEntity<AdminTaskDto> createTask(
            @Valid @RequestBody AdminCreateTaskRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(adminTaskCreationService.createManualTask(request, admin));
    }

    @PostMapping("/{id}/claim")
    @Operation(summary = "Claim an OPEN task that is unassigned or routed to me (moves to IN_PROGRESS)")
    public ResponseEntity<AdminTaskDto> claimTask(
            @PathVariable Long id,
            @AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.ok(adminTaskService.claimTask(id, admin));
    }

    @PostMapping("/{id}/assign")
    @Operation(summary = "Route or transfer a task to another admin (adminId null returns an OPEN task to the pool)")
    public ResponseEntity<AdminTaskDto> assignTask(
            @PathVariable Long id,
            @Valid @RequestBody AdminAssignTaskRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.ok(adminTaskService.assignTask(id, request, admin));
    }

    @PostMapping("/{id}/close")
    @Operation(summary = "Close a manual task with a resolution note (complaint, appeal and support tasks close through their decision)")
    public ResponseEntity<AdminTaskDto> closeTask(
            @PathVariable Long id,
            @Valid @RequestBody AdminCloseTaskRequest request,
            @AuthenticationPrincipal AdminAccount admin) {
        return ResponseEntity.ok(adminTaskService.closeTask(id, request.resolutionNote(), admin));
    }
}
