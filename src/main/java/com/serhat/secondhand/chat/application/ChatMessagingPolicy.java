package com.serhat.secondhand.chat.application;

import com.serhat.secondhand.chat.enricher.ChatEnrichmentContext;
import com.serhat.secondhand.chat.entity.ChatRoom;
import com.serhat.secondhand.chat.util.ChatErrorCodes;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.user.application.UserBlockService;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.UUID;

/**
 * Whether two people may write to each other. A block closes every room; besides that a listing room follows the
 * listing's messaging switch and a direct room the recipient's own switch.
 */
@Component
@RequiredArgsConstructor
public class ChatMessagingPolicy {

    static final String LOCK_BLOCKED = "BLOCKED";
    static final String LOCK_LISTING = "LISTING_MESSAGING_DISABLED";
    static final String LOCK_USER = "USER_MESSAGING_DISABLED";

    private final UserBlockService userBlockService;
    private final ListingRepository listingRepository;

    /** Throws when {@code sender} may not write to {@code recipient} in this room. */
    public void requireAllowed(ChatRoom room, User sender, User recipient) {
        if (room.getListingId() == null) {
            requireDirectAllowed(sender.getId(), recipient);
            return;
        }
        userBlockService.requireNotBlocked(sender.getId(), recipient.getId());
        Listing listing = listingRepository.findById(UUID.fromString(room.getListingId())).orElse(null);
        if (listing != null && !listing.isCanSendMessage()) {
            throw new BusinessException(ChatErrorCodes.CHAT_DISABLED_BY_SELLER);
        }
    }

    public void requireDirectAllowed(Long senderId, User recipient) {
        userBlockService.requireNotBlocked(senderId, recipient.getId());
        if (!recipient.isCanSendMessage()) {
            throw new BusinessException(ChatErrorCodes.CHAT_DISABLED_BY_USER);
        }
    }

    public void requireListingAllowed(Long buyerId, Listing listing) {
        userBlockService.requireNotBlocked(buyerId, listing.getSeller().getId());
        if (!listing.isCanSendMessage()) {
            throw new BusinessException(ChatErrorCodes.CHAT_DISABLED_BY_SELLER);
        }
    }

    /** The same rule for the room list: why the viewer cannot write, or {@code null} when nothing stops them. */
    String lockReason(ChatRoom room, Long viewerId, ChatEnrichmentContext context, Set<Long> hiddenUserIds) {
        Long otherId = room.getParticipantIds().stream().filter(id -> !id.equals(viewerId)).findFirst().orElse(null);
        if (otherId != null && hiddenUserIds.contains(otherId)) {
            return LOCK_BLOCKED;
        }
        if (room.getListingId() != null) {
            Listing listing = context.getListing(room.getListingId());
            return listing != null && !listing.isCanSendMessage() ? LOCK_LISTING : null;
        }
        User other = otherId == null ? null : context.getUser(otherId);
        return other != null && !other.isCanSendMessage() ? LOCK_USER : null;
    }
}
