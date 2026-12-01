package com.serhat.secondhand.admin.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Hub view of one user. Counts link to the filtered admin lists (listings by seller, orders by buyer or seller,
 * complaints and appeals by party, support requests by requester); {@code adminActions} are the admin audit
 * entries that targeted this user; {@code sanctions} is the user's full sanction history, newest first.
 */
public record AdminUserDetailDto(
        AdminUserSummaryDto summary,
        String phoneNumber,
        LocalDate accountCreationDate,
        LocalDateTime lastLoginDate,
        LocalDateTime lastPenalizedAt,
        long listingCount,
        long activeListingCount,
        long ordersAsBuyerCount,
        long ordersAsSellerCount,
        long complaintsAgainstCount,
        long openComplaintsAgainstCount,
        long complaintsFiledCount,
        long pendingAppealCount,
        long supportRequestCount,
        long openSupportRequestCount,
        List<AdminAuditEntryDto> adminActions,
        List<AdminSanctionDto> sanctions
) {
}
