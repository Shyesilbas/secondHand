package com.serhat.secondhand.user.dto;

import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import com.serhat.secondhand.user.domain.entity.enums.SanctionSource;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;

import java.time.LocalDateTime;
import java.util.Set;
import java.util.UUID;

/**
 * The user's own view of a sanction: what it blocks, why, until when. {@code appealViaSupport} is true
 * for admin and legacy sanctions (appealed through a help request); a complaint sanction is appealed on
 * its complaint ({@code complaintId}).
 */
public record UserSanctionDto(
        UUID id,
        String sanctionNo,
        Set<RestrictedAction> actions,
        boolean accountBlock,
        SanctionReasonCategory reasonCategory,
        String userMessage,
        SanctionSource source,
        SanctionStatus status,
        String complaintId,
        LocalDateTime startsAt,
        LocalDateTime endsAt,
        boolean appealViaSupport
) {
}
