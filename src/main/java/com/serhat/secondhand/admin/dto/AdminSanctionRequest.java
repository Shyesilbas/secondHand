package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.Set;

/**
 * A new sanction. {@code userMessage} is shown to the user (banner, email); {@code internalNote} stays
 * with admins. An account block may leave {@code endsAt} empty (permanent); action restrictions need a
 * future end. The links are optional and must concern the user.
 */
public record AdminSanctionRequest(
        Set<RestrictedAction> actions,
        boolean accountBlock,
        LocalDateTime endsAt,

        @NotNull(message = "Reason category is required")
        SanctionReasonCategory reasonCategory,

        @NotBlank(message = "A message for the user is required")
        @Size(max = 1000, message = "Message must not exceed 1000 characters")
        String userMessage,

        @NotBlank(message = "Internal note is required")
        @Size(max = 2000, message = "Internal note must not exceed 2000 characters")
        String internalNote,

        @Size(max = 36) String complaintId,
        Long supportRequestId,
        @Size(max = 50) String orderNumber,

        boolean suspendActiveListings
) {
}
