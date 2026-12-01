package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.complaint.PenaltyAction;

import java.util.List;

/**
 * The complained-about user's position on the sanction ladder and the penalty the next upheld complaint gets
 * ({@code SanctionPolicy.recommendNextStep}), with their recent complaint history.
 */
public record AdminSanctionLadderDto(
        int effectiveWarnings,
        long upheldComplaintCount,
        long priorTempBanCount,
        int warningEscalationThreshold,
        int tempBansBeforePermBan,
        PenaltyAction recommendedAction,
        String recommendationExplanation,
        List<AdminComplaintHistoryItemDto> recentHistory
) {
}
