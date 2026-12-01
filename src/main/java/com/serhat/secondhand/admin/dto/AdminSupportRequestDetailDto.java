package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.support.dto.SupportRequestItemDto;

import java.util.List;

/**
 * One help request with everything needed to answer it: the selected order lines (with sellers), the order,
 * the payment record it was raised from, the sanction an appeal is about ({@code appealedSanction}), sanctions
 * applied from this request ({@code linkedSanctions}) and the requester's moderation standing.
 */
public record AdminSupportRequestDetailDto(
        AdminSupportRequestSummaryDto summary,
        String message,
        String adminResponse,
        Long handledByAdminId,
        String handledByAdminName,
        AdminUserSummaryDto requester,
        List<SupportRequestItemDto> items,
        AdminOrderSummaryDto order,
        AdminPaymentRefDto payment,
        AdminSanctionDto appealedSanction,
        List<AdminSanctionDto> linkedSanctions,
        long otherOpenRequestsByUser
) {
}
