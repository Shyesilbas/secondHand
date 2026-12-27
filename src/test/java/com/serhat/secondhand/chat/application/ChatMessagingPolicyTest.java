package com.serhat.secondhand.chat.application;

import com.serhat.secondhand.chat.enricher.ChatEnrichmentContext;
import com.serhat.secondhand.chat.entity.ChatRoom;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.listing.domain.entity.BooksListing;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.user.application.UserBlockService;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.util.UserErrorCodes;
import org.junit.jupiter.api.Test;

import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

/** The lock shown in the room list and the check made when a message is sent must agree. */
class ChatMessagingPolicyTest {

    private final UserBlockService blocks = mock(UserBlockService.class);
    private final ListingRepository listings = mock(ListingRepository.class);
    private final ChatMessagingPolicy policy = new ChatMessagingPolicy(blocks, listings);

    private static User user(long id, boolean canSendMessage) {
        User user = User.builder().id(id).build();
        user.setCanSendMessage(canSendMessage);
        return user;
    }

    private static ChatRoom room(Listing listing) {
        ChatRoom room = new ChatRoom();
        room.setListingId(listing == null ? null : listing.getId().toString());
        room.setParticipantIds(Set.of(1L, 2L));
        return room;
    }

    private void assertLocked(ChatRoom room, User other, Listing listing, Set<Long> hidden, String reason, String errorCode) {
        var context = new ChatEnrichmentContext(Map.of(other.getId(), other), Map.of(),
                listing == null ? Map.of() : Map.of(listing.getId(), listing));
        assertThat(policy.lockReason(room, 1L, context, hidden)).isEqualTo(reason);
        if (errorCode == null) {
            policy.requireAllowed(room, user(1L, true), other);
        } else {
            assertThatThrownBy(() -> policy.requireAllowed(room, user(1L, true), other))
                    .isInstanceOfSatisfying(BusinessException.class, e -> assertThat(e.getErrorCode()).isEqualTo(errorCode));
        }
    }

    @Test
    void directRoomFollowsTheOtherUsersSwitch() {
        assertLocked(room(null), user(2L, true), null, Set.of(), null, null);
        assertLocked(room(null), user(2L, false), null, Set.of(), ChatMessagingPolicy.LOCK_USER, "CHAT_DISABLED_BY_USER");
    }

    @Test
    void listingRoomFollowsTheListingAndIgnoresTheUsersSwitch() {
        Listing open = BooksListing.builder().id(UUID.randomUUID()).canSendMessage(true).build();
        Listing closed = BooksListing.builder().id(UUID.randomUUID()).canSendMessage(false).build();
        when(listings.findById(open.getId())).thenReturn(Optional.of(open));
        when(listings.findById(closed.getId())).thenReturn(Optional.of(closed));

        assertLocked(room(open), user(2L, false), open, Set.of(), null, null);
        assertLocked(room(closed), user(2L, true), closed, Set.of(), ChatMessagingPolicy.LOCK_LISTING, "CHAT_DISABLED_BY_SELLER");
    }

    @Test
    void aBlockComesFirst() {
        doThrow(new BusinessException(UserErrorCodes.USER_BLOCKED)).when(blocks).requireNotBlocked(1L, 2L);

        assertLocked(room(null), user(2L, false), null, Set.of(2L), ChatMessagingPolicy.LOCK_BLOCKED, "USER_BLOCKED");
    }
}
