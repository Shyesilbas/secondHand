package com.serhat.secondhand.admin.api;

import com.serhat.secondhand.admin.application.AdminOrderService;
import com.serhat.secondhand.admin.dto.AdminOrderDetailDto;
import com.serhat.secondhand.admin.dto.AdminOrderSummaryDto;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.payment.entity.PaymentStatus;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/orders")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@SecurityRequirement(name = "bearerAuth")
@Tag(name = "Admin Orders (Read-Only)", description = "Read-only order and escrow inspection for administrators")
public class AdminOrderController {

    private final AdminOrderService adminOrderService;

    @GetMapping
    @Operation(summary = "List orders with filters, including buyer or seller (read-only)")
    public ResponseEntity<Page<AdminOrderSummaryDto>> listOrders(
            @RequestParam(required = false) String orderNumber,
            @RequestParam(required = false) OrderStatus status,
            @RequestParam(required = false) PaymentStatus paymentStatus,
            @RequestParam(required = false) Long buyerId,
            @RequestParam(required = false) Long sellerId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        var filter = new AdminOrderService.OrderFilter(orderNumber, status, paymentStatus, buyerId, sellerId);
        return ResponseEntity.ok(adminOrderService.listOrders(filter, page, size));
    }

    @GetMapping("/{orderNumber}")
    @Operation(summary = "Get order detail with lines, pricing, shipping, escrows, payment records and help requests (read-only)")
    public ResponseEntity<AdminOrderDetailDto> getOrderDetail(@PathVariable String orderNumber) {
        return ResponseEntity.ok(adminOrderService.getOrderDetail(orderNumber));
    }
}
