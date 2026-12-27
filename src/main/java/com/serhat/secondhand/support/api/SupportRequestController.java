package com.serhat.secondhand.support.api;

import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.support.application.SupportRequestService;
import com.serhat.secondhand.support.dto.CreateSupportRequestRequest;
import com.serhat.secondhand.support.dto.SupportRequestDto;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/support-requests")
@Tag(name = "Support Requests", description = "Help requests raised from orders and payment records")
public class SupportRequestController {

    private final SupportRequestService supportRequestService;

    @PostMapping
    @Operation(summary = "Ask the admin team for help on an order or payment record, with the affected order lines")
    public ResponseEntity<SupportRequestDto> create(
            @Valid @RequestBody CreateSupportRequestRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.created(supportRequestService.create(currentUser.id(), request));
    }

    @GetMapping("/me")
    @Operation(summary = "List my help requests, optionally for one order or payment record")
    public ResponseEntity<Page<SupportRequestDto>> listMine(
            @RequestParam(required = false) Long orderId,
            @RequestParam(required = false) UUID paymentId,
            @RequestParam(required = false) UUID sanctionId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(supportRequestService.listMine(currentUser.id(), orderId, paymentId, sanctionId, page, size));
    }
}
