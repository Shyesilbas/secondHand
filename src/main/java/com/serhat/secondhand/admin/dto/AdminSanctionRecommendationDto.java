package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;

import java.util.List;
import java.util.Set;

/**
 * What the sanction policy suggests for a reason category and this user's record. {@code durationDays}
 * is null for a permanent account block; {@code level} counts earlier sanctions inside {@code windowDays}
 * (capped at 3); {@code requiresApproval} is true when the suggestion needs a second admin.
 */
public record AdminSanctionRecommendationDto(
        SanctionReasonCategory reasonCategory,
        Set<RestrictedAction> actions,
        boolean accountBlock,
        Integer durationDays,
        boolean suspendActiveListings,
        int level,
        int priorCount,
        List<String> priorSanctionNos,
        long windowDays,
        boolean requiresApproval
) {
}
