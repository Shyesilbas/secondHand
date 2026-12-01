package com.serhat.secondhand.admin.dto;

import java.time.LocalDateTime;
import java.util.List;

/** Read-only case view of one order: lines, money, escrow per line, payment records and help requests. */
public record AdminOrderDetailDto(
        AdminOrderSummaryDto order,
        AdminOrderPricingDto pricing,
        String paymentReference,
        String paymentProviderName,
        String shippingCity,
        String meetupLocation,
        LocalDateTime completedAt,
        AdminShippingDto shipping,
        List<AdminOrderItemDto> items,
        List<AdminEscrowItemDto> escrows,
        List<AdminPaymentRefDto> payments,
        List<AdminSupportRequestSummaryDto> supportRequests
) {
}
