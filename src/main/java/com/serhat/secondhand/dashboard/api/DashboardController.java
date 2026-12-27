package com.serhat.secondhand.dashboard.api;

import com.serhat.secondhand.dashboard.application.BuyerDashboardService;
import com.serhat.secondhand.dashboard.application.SellerDashboardService;
import com.serhat.secondhand.dashboard.dto.BuyerDashboardDto;
import com.serhat.secondhand.dashboard.dto.SellerDashboardDto;
import com.serhat.secondhand.dashboard.util.DateRangeHelper;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;

@RestController
@RequestMapping("/api/v1/dashboards")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Dashboard", description = "Analytics dashboard operations")
public class DashboardController {

    private final SellerDashboardService sellerDashboardService;
    private final BuyerDashboardService buyerDashboardService;
    private final DateRangeHelper dateRangeHelper;

    @GetMapping("/seller")
    @Operation(summary = "Get seller dashboard", description = "Retrieve analytics dashboard for seller")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Dashboard retrieved successfully"),
        @ApiResponse(responseCode = "401", description = "Unauthorized")
    })
    public ResponseEntity<SellerDashboardDto> getSellerDashboard(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime endDate) {
        
        endDate = dateRangeHelper.normalizeEndDate(endDate);
        startDate = dateRangeHelper.normalizeStartDate(startDate, endDate);
        
        log.info("API request for seller dashboard from {} to {} for userId: {}", startDate, endDate, currentUser.id());
        SellerDashboardDto dashboard = sellerDashboardService.getSellerDashboard(currentUser.id(), startDate, endDate);
        return ResponseEntity.ok(dashboard);
    }

    @GetMapping("/buyer")
    @Operation(summary = "Get buyer dashboard", description = "Retrieve analytics dashboard for buyer")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Dashboard retrieved successfully"),
        @ApiResponse(responseCode = "401", description = "Unauthorized")
    })
    public ResponseEntity<BuyerDashboardDto> getBuyerDashboard(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime endDate) {
        
        endDate = dateRangeHelper.normalizeEndDate(endDate);
        startDate = dateRangeHelper.normalizeStartDate(startDate, endDate);
        
        log.info("API request for buyer dashboard from {} to {} for userId: {}", startDate, endDate, currentUser.id());
        BuyerDashboardDto dashboard = buyerDashboardService.getBuyerDashboard(currentUser.id(), startDate, endDate);
        return ResponseEntity.ok(dashboard);
    }
}

