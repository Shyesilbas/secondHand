package com.serhat.secondhand.chat.application;

import com.serhat.secondhand.chat.dto.ChatRoomDto;
import com.serhat.secondhand.chat.enricher.ChatEnrichmentContext;
import com.serhat.secondhand.chat.enricher.ChatRoomEnricher;
import com.serhat.secondhand.chat.entity.ChatRoom;
import com.serhat.secondhand.chat.mapper.ChatRoomMapper;
import com.serhat.secondhand.chat.repository.MessageRepository;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.application.UserBlockService;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Room rows as one participant sees them: other side, listing title, unread count and messaging lock. */
@Component
@RequiredArgsConstructor
public class ChatRoomViewAssembler {

    private final UserService userService;
    private final ListingRepository listingRepository;
    private final MessageRepository messageRepository;
    private final UserBlockService userBlockService;
    private final ChatMessagingPolicy messagingPolicy;
    private final ChatRoomMapper chatRoomMapper;
    private final ChatRoomEnricher chatRoomEnricher;

    public ChatRoomDto toDto(ChatRoom room, Long viewerId) {
        return toDtos(List.of(room), viewerId).get(0);
    }

    /** Loads the people, listings and unread counts of all rooms with one query each. */
    public List<ChatRoomDto> toDtos(List<ChatRoom> rooms, Long viewerId) {
        Set<Long> userIds =
                rooms.stream()
                        .flatMap(r -> r.getParticipantIds().stream())
                        .collect(Collectors.toSet());

        Map<Long, User> userMap =
                userService.findAllByIds(new ArrayList<>(userIds))
                        .stream()
                        .collect(Collectors.toMap(User::getId, u -> u));

        Set<UUID> listingIds =
                rooms.stream()
                        .map(ChatRoom::getListingId)
                        .filter(Objects::nonNull)
                        .map(UUID::fromString)
                        .collect(Collectors.toSet());

        Map<UUID, Listing> listingMap =
                listingRepository.findAllById(listingIds)
                        .stream()
                        .collect(Collectors.toMap(Listing::getId, l -> l));

        Map<Long, Long> unreadCountMap =
                messageRepository.countUnreadMessagesByRoomIdsAndUserId(
                        rooms.stream().map(ChatRoom::getId).collect(Collectors.toList()),
                        viewerId
                );

        ChatEnrichmentContext context =
                new ChatEnrichmentContext(userMap, unreadCountMap, listingMap);
        Set<Long> hiddenUserIds = userBlockService.getMutuallyHiddenUserIds(viewerId);

        return rooms.stream()
                .map(room -> {
                    ChatRoomDto dto = chatRoomMapper.toDto(room);

                    if (room.getListingId() != null) {
                        Listing listing = context.getListing(room.getListingId());
                        if (listing != null) {
                            dto.setListingTitle(listing.getTitle());
                        }
                    }

                    chatRoomEnricher.enrich(room, viewerId, context, dto);
                    String lockReason = messagingPolicy.lockReason(room, viewerId, context, hiddenUserIds);
                    dto.setMessagingDisabled(lockReason != null);
                    dto.setMessagingDisabledReason(lockReason);
                    return dto;
                })
                .collect(Collectors.toList());
    }
}
