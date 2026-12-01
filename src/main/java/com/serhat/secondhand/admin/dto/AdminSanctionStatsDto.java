package com.serhat.secondhand.admin.dto;

/** Counters for the sanctions overview; "recent" windows are counted back from now. */
public record AdminSanctionStatsDto(
        long activeTotal,
        long activeAccountBlocks,
        long pendingApproval,
        long endingWithin24Hours,
        long appliedLast7Days,
        long liftedLast7Days,
        long policyDeviationsLast30Days
) {
}
