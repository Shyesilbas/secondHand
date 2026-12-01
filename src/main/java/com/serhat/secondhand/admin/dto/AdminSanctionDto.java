package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import com.serhat.secondhand.user.domain.entity.enums.SanctionSource;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;

import java.time.LocalDateTime;
import java.util.Set;
import java.util.UUID;

/**
 * Admin view of one sanction with its links; {@code effective} is true while it restricts the user.
 * {@code policyFollowed} is false when the admin went lighter than the policy suggested; the
 * {@code decided*} fields belong to the second admin of a pending account block.
 */
public record AdminSanctionDto(
        UUID id,
        String sanctionNo,
        Long userId,
        Set<RestrictedAction> actions,
        boolean accountBlock,
        SanctionSource source,
        SanctionReasonCategory reasonCategory,
        String userMessage,
        String internalNote,
        String complaintId,
        Long supportRequestId,
        String orderNumber,
        SanctionStatus status,
        boolean effective,
        LocalDateTime startsAt,
        LocalDateTime endsAt,
        String createdByLabel,
        LocalDateTime liftedAt,
        String liftedByLabel,
        String liftReason,
        String liftUserMessage,
        String userEmail,
        String userFullName,
        boolean suspendListings,
        Integer policyLevel,
        Boolean policyFollowed,
        Long createdByAdminId,
        String decidedByLabel,
        LocalDateTime decidedAt,
        String decisionNote
) {
}
