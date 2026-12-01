package com.serhat.secondhand.user.dto;

import java.time.LocalDateTime;
import java.util.List;

/**
 * The current user's moderation restrictions, for the frontend banner. {@code bannedUntil} is the last
 * end among the running sanctions; it is null for a permanent ban and when the user is not restricted.
 * {@code sanctions} lists the running sanctions with the message written for the user.
 */
public record RestrictionStatusDto(
        boolean restricted,
        boolean permanent,
        LocalDateTime bannedUntil,
        boolean canSendMessages,
        boolean canCreateListings,
        boolean canMakeOffers,
        boolean canCheckout,
        List<UserSanctionDto> sanctions
) {
}
