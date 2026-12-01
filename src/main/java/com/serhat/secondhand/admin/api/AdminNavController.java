package com.serhat.secondhand.admin.api;

import com.serhat.secondhand.admin.application.AdminNavCountService;
import com.serhat.secondhand.admin.dto.AdminNavCountsDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/nav-counts")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Admin Navigation", description = "Attention counts for the admin sidebar")
public class AdminNavController {

    private final AdminNavCountService adminNavCountService;

    @GetMapping
    @Operation(summary = "Overdue help requests, pending appeals, pending account-block approvals and failed outbox events")
    public ResponseEntity<AdminNavCountsDto> getCounts() {
        return ResponseEntity.ok(adminNavCountService.getCounts());
    }
}
