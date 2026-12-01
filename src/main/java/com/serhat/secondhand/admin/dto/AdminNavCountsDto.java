package com.serhat.secondhand.admin.dto;

/** Work that needs attention, shown as counts next to the admin sidebar entries. */
public record AdminNavCountsDto(
        long overdueSupportRequests,
        long pendingAppeals,
        long pendingSanctionApprovals,
        long failedOutboxEvents
) {
}
