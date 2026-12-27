package com.serhat.secondhand.chat.application;

import com.serhat.secondhand.chat.dto.ChatRoomDto;
import com.serhat.secondhand.chat.entity.ChatRoom;
import com.serhat.secondhand.chat.entity.ChatRoomHide;
import com.serhat.secondhand.chat.mapper.ChatRoomMapper;
import com.serhat.secondhand.chat.repository.ChatRoomHideRepository;
import com.serhat.secondhand.chat.repository.ChatRoomRepository;
import com.serhat.secondhand.chat.repository.MessageRepository;
import com.serhat.secondhand.chat.util.ChatErrorCodes;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.user.application.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Conversations: the room list, opening a direct or listing chat and hiding one from the caller's list. */
@Service
@RequiredArgsConstructor
public class ChatRoomService {

    private final ChatRoomRepository chatRoomRepository;
    private final ChatRoomHideRepository chatRoomHideRepository;
    private final MessageRepository messageRepository;
    private final ListingRepository listingRepository;
    private final UserService userService;
    private final ChatAuthorizationService chatAuthorizationService;
    private final ChatMessagingPolicy messagingPolicy;
    private final ChatRoomMapper chatRoomMapper;
    private final ChatRoomViewAssembler roomViewAssembler;

    @Transactional(readOnly = true)
    public Page<ChatRoomDto> getUserChatRooms(Long userId, Pageable pageable) {
        Page<Long> idPage = chatRoomRepository.findRoomIdPageByParticipantId(userId, pageable);
        if (idPage.isEmpty()) {
            return new PageImpl<>(List.of(), idPage.getPageable(), idPage.getTotalElements());
        }
        Map<Long, ChatRoom> roomsById =
                chatRoomRepository.findAllWithParticipantsByIdIn(idPage.getContent())
                        .stream()
                        .collect(Collectors.toMap(ChatRoom::getId, r -> r));
        // Keep the page order; a room deleted between the two queries is skipped.
        List<ChatRoom> rooms = idPage.getContent().stream()
                .map(roomsById::get)
                .filter(Objects::nonNull)
                .collect(Collectors.toList());
        return new PageImpl<>(roomViewAssembler.toDtos(rooms, userId), idPage.getPageable(), idPage.getTotalElements());
    }

    @Transactional
    public ChatRoomDto createOrGetDirectChat(Long user1, Long user2) {
        if (user1 != null && user1.equals(user2)) {
            throw new BusinessException(ChatErrorCodes.CHAT_WITH_SELF);
        }
        Result<Void> validationResult = chatAuthorizationService.validateUsersExist(user1, user2);
        if (validationResult.isError()) {
            throw ChatAuthorizationService.toBusinessException(validationResult, ChatErrorCodes.RECIPIENT_USER_NOT_FOUND);
        }

        messagingPolicy.requireDirectAllowed(user1, userService.findById(user2).getData());

        chatRoomRepository.lockConversation(
                "chat:direct:" + Math.min(user1, user2) + ":" + Math.max(user1, user2));
        return chatRoomRepository
                .findDirectChatRoom(user1, user2)
                .map(room -> roomViewAssembler.toDto(room, user1))
                .orElseGet(() -> {
                    ChatRoom room =
                            chatRoomMapper.toEntity(
                                    "Direct Chat",
                                    ChatRoom.RoomType.DIRECT,
                                    null
                            );
                    room.setParticipantIds(Set.of(user1, user2));
                    ChatRoom saved = chatRoomRepository.save(room);
                    return roomViewAssembler.toDto(saved, user1);
                });
    }

    @Transactional
    public ChatRoomDto createOrGetListingChat(Long userId, String listingId) {
        Listing listing = parseListingId(listingId)
                .flatMap(listingRepository::findById)
                .orElseThrow(() -> new BusinessException(ChatErrorCodes.LISTING_NOT_FOUND));
        if (listing.getSeller().getId().equals(userId)) {
            throw new BusinessException(ChatErrorCodes.CHAT_WITH_SELF);
        }

        messagingPolicy.requireListingAllowed(userId, listing);

        chatRoomRepository.lockConversation("chat:listing:" + listing.getId() + ":" + userId);
        List<ChatRoom> existingRooms = chatRoomRepository.findListingChatRooms(listingId, userId);
        if (!existingRooms.isEmpty()) {
            ChatRoom existingRoom = existingRooms.get(0);
            if (existingRoom.getParticipantIds().contains(listing.getSeller().getId())) {
                return roomViewAssembler.toDto(existingRoom, userId);
            }
        }

        // Only a new conversation needs an open listing; an existing one stays reachable after the sale.
        if (listing.getStatus() == null || !listing.getStatus().isPublicBrowsable()) {
            throw new BusinessException(ChatErrorCodes.LISTING_NOT_AVAILABLE_FOR_CHAT);
        }

        ChatRoom room =
                chatRoomMapper.toEntity(
                        "Chat about: " + listing.getTitle(),
                        ChatRoom.RoomType.LISTING,
                        listingId
                );

        room.setParticipantIds(Set.of(userId, listing.getSeller().getId()));
        ChatRoom saved = chatRoomRepository.save(room);
        return roomViewAssembler.toDto(saved, userId);
    }

    @Transactional
    public void deleteConversation(Long chatRoomId, Long userId) {
        Result<ChatRoom> roomResult = chatAuthorizationService.authorizeRoomAccess(chatRoomId, userId);
        if (roomResult.isError()) {
            throw ChatAuthorizationService.toBusinessException(roomResult, ChatErrorCodes.ACCESS_DENIED);
        }

        // Hide for this user only: deleting rows would erase the other participant's history and the evidence
        // a complaint about this conversation relies on.
        ChatRoomHide hide = chatRoomHideRepository.findByChatRoomIdAndUserId(chatRoomId, userId)
                .orElseGet(() -> ChatRoomHide.builder().chatRoomId(chatRoomId).userId(userId).build());
        hide.setHiddenAt(LocalDateTime.now());
        chatRoomHideRepository.save(hide);
        messageRepository.markMessagesAsRead(chatRoomId, userId);
    }

    private static Optional<UUID> parseListingId(String listingId) {
        try {
            return Optional.of(UUID.fromString(listingId));
        } catch (IllegalArgumentException | NullPointerException e) {
            return Optional.empty();
        }
    }
}
