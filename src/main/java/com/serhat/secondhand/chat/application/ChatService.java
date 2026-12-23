package com.serhat.secondhand.chat.application;

import com.serhat.secondhand.user.application.UserRestrictionService;
import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.chat.dto.ChatMessageDto;
import com.serhat.secondhand.chat.dto.ChatRoomDto;
import com.serhat.secondhand.chat.enricher.ChatEnrichmentContext;
import com.serhat.secondhand.chat.enricher.ChatRoomEnricher;
import com.serhat.secondhand.chat.entity.ChatRoom;
import com.serhat.secondhand.chat.entity.ChatRoomHide;
import com.serhat.secondhand.chat.entity.Message;
import com.serhat.secondhand.chat.mapper.ChatMessageMapper;
import com.serhat.secondhand.chat.mapper.ChatRoomMapper;
import com.serhat.secondhand.chat.notification.ChatNotificationService;
import com.serhat.secondhand.chat.repository.ChatRoomRepository;
import com.serhat.secondhand.chat.repository.MessageRepository;
import com.serhat.secondhand.chat.util.ChatErrorCodes;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.user.application.IUserService;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.offer.entity.Offer;
import com.serhat.secondhand.offer.repository.OfferRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ChatService {

    static final String MESSAGING_LOCK_BLOCKED = "BLOCKED";
    static final String MESSAGING_LOCK_LISTING = "LISTING_MESSAGING_DISABLED";
    static final String MESSAGING_LOCK_USER = "USER_MESSAGING_DISABLED";

    private final UserRestrictionService userRestrictionService;

    private final ChatRoomRepository chatRoomRepository;
    private final MessageRepository messageRepository;
    private final ListingRepository listingRepository;
    private final IUserService userService;
    private final ChatRoomMapper chatRoomMapper;
    private final ChatMessageMapper chatMessageMapper;
    private final ChatRoomEnricher chatRoomEnricher;
    private final ChatNotificationService notificationService;
    private final ChatRoomUpdater chatRoomUpdater;
    private final ChatAuthorizationService chatAuthorizationService;
    private final com.serhat.secondhand.offer.application.IOfferService offerService;
    private final com.serhat.secondhand.offer.repository.OfferRepository offerRepository;
    private final com.serhat.secondhand.user.application.UserBlockService userBlockService;
    private final com.serhat.secondhand.chat.repository.ChatRoomHideRepository chatRoomHideRepository;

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

        Set<Long> userIds =
                rooms.stream()
                        .flatMap(r -> r.getParticipantIds().stream())
                        .collect(Collectors.toSet());

        List<Long> userIdList = new ArrayList<>(userIds);

        Map<Long, User> userMap =
                userService.findAllByIds(userIdList)
                        .stream()
                        .collect(Collectors.toMap(User::getId, u -> u));


        Set<UUID> listingIds =
                rooms.stream()
                        .map(ChatRoom::getListingId)
                        .filter(id -> id != null)
                        .map(UUID::fromString)
                        .collect(Collectors.toSet());

        Map<UUID, Listing> listingMap =
                listingRepository.findAllById(listingIds)
                        .stream()
                        .collect(Collectors.toMap(Listing::getId, l -> l));

        Map<Long, Long> unreadCountMap =
                messageRepository.countUnreadMessagesByRoomIdsAndUserId(
                        rooms.stream().map(ChatRoom::getId).collect(Collectors.toList()),
                        userId
                );

        ChatEnrichmentContext context =
                new ChatEnrichmentContext(userMap, unreadCountMap, listingMap);
        Set<Long> hiddenUserIds = userBlockService.getMutuallyHiddenUserIds(userId);

        List<ChatRoomDto> dtos = rooms.stream()
                .map(room -> {
                    ChatRoomDto dto = chatRoomMapper.toDto(room);

                    if (room.getListingId() != null) {
                        Listing listing = context.getListing(room.getListingId());
                        if (listing != null) {
                            dto.setListingTitle(listing.getTitle());
                        }
                    }

                    chatRoomEnricher.enrich(room, userId, context, dto);
                    applyMessagingLock(dto, room, userId, context, hiddenUserIds);
                    return dto;
                })
                .collect(Collectors.toList());
        return new PageImpl<>(dtos, idPage.getPageable(), idPage.getTotalElements());
    }

    /** Tek oda için liste endpoint'i ile aynı enrich (isim, listing başlığı, unread). */
    private ChatRoomDto mapAndEnrich(ChatRoom room, Long viewerUserId) {
        ChatRoomDto dto = chatRoomMapper.toDto(room);

        List<Long> participantIds = new ArrayList<>(room.getParticipantIds());
        Map<Long, User> userMap =
                userService.findAllByIds(participantIds).stream()
                        .collect(Collectors.toMap(User::getId, u -> u));

        Map<Long, Long> unreadCountMap =
                messageRepository.countUnreadMessagesByRoomIdsAndUserId(
                        List.of(room.getId()), viewerUserId);

        Map<UUID, Listing> listingMap = Map.of();
        if (room.getListingId() != null) {
            Listing listingEntity =
                    listingRepository.findById(UUID.fromString(room.getListingId())).orElse(null);
            if (listingEntity != null) {
                listingMap = Map.of(listingEntity.getId(), listingEntity);
                dto.setListingTitle(listingEntity.getTitle());
            }
        }

        ChatEnrichmentContext context =
                new ChatEnrichmentContext(userMap, unreadCountMap, listingMap);

        chatRoomEnricher.enrich(room, viewerUserId, context, dto);
        applyMessagingLock(dto, room, viewerUserId, context, userBlockService.getMutuallyHiddenUserIds(viewerUserId));
        return dto;
    }

    private void applyMessagingLock(ChatRoomDto dto, ChatRoom room, Long viewerId, ChatEnrichmentContext context,
                                    Set<Long> hiddenUserIds) {
        Long otherId = room.getParticipantIds().stream().filter(id -> !id.equals(viewerId)).findFirst().orElse(null);
        String reason = null;
        if (otherId != null && hiddenUserIds.contains(otherId)) {
            reason = MESSAGING_LOCK_BLOCKED;
        } else if (room.getListingId() != null) {
            Listing listing = context.getListing(room.getListingId());
            if (listing != null && !listing.isCanSendMessage()) {
                reason = MESSAGING_LOCK_LISTING;
            }
        } else if (otherId != null) {
            User other = context.getUser(otherId);
            if (other != null && !other.isCanSendMessage()) {
                reason = MESSAGING_LOCK_USER;
            }
        }
        dto.setMessagingDisabled(reason != null);
        dto.setMessagingDisabledReason(reason);
    }

    /** Throws when a block or a messaging switch forbids a message from {@code sender} to {@code recipient}. */
    private void requireMessagingAllowed(ChatRoom room, User sender, User recipient) {
        userBlockService.requireNotBlocked(sender.getId(), recipient.getId());
        if (room.getListingId() != null) {
            Listing listing = listingRepository.findById(UUID.fromString(room.getListingId())).orElse(null);
            if (listing != null && !listing.isCanSendMessage()) {
                throw new BusinessException(ChatErrorCodes.CHAT_DISABLED_BY_SELLER);
            }
        } else if (!recipient.isCanSendMessage()) {
            throw new BusinessException(ChatErrorCodes.CHAT_DISABLED_BY_USER);
        }
    }

    @Transactional
    public ChatRoomDto createOrGetDirectChat(Long user1, Long user2) {
        if (user1 != null && user1.equals(user2)) {
            throw new BusinessException(ChatErrorCodes.CHAT_WITH_SELF);
        }
        Result<Void> validationResult = chatAuthorizationService.validateUsersExist(user1, user2);
        if (validationResult.isError()) {
            throw new IllegalArgumentException("Unable to create chat. Please ensure both users exist.");
        }

        userBlockService.requireNotBlocked(user1, user2);
        User target = userService.findById(user2).getData();
        if (!target.isCanSendMessage()) {
            throw new BusinessException(ChatErrorCodes.CHAT_DISABLED_BY_USER);
        }

        return chatRoomRepository
                .findDirectChatRoom(user1, user2)
                .map(room -> mapAndEnrich(room, user1))
                .orElseGet(() -> {
                    ChatRoom room =
                            chatRoomMapper.toEntity(
                                    "Direct Chat",
                                    ChatRoom.RoomType.DIRECT,
                                    null
                            );
                    room.setParticipantIds(Set.of(user1, user2));
                    ChatRoom saved = chatRoomRepository.save(room);
                    return mapAndEnrich(saved, user1);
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

        userBlockService.requireNotBlocked(userId, listing.getSeller().getId());
        if (!listing.isCanSendMessage()) {
            throw new BusinessException(ChatErrorCodes.CHAT_DISABLED_BY_SELLER);
        }

        List<ChatRoom> existingRooms = chatRoomRepository.findListingChatRooms(listingId, userId);
        if (!existingRooms.isEmpty()) {
            ChatRoom existingRoom = existingRooms.get(0);
            if (existingRoom.getParticipantIds().contains(listing.getSeller().getId())) {
                return mapAndEnrich(existingRoom, userId);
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
        return mapAndEnrich(saved, userId);
    }


    @Transactional

    public ChatMessageDto sendMessage(ChatMessageDto dto) {
        userRestrictionService.require(dto.getSenderId(), RestrictedAction.SEND_MESSAGE);

        Result<Void> contentResult = chatAuthorizationService.validateMessageContent(dto.getContent());
        if (contentResult.isError()) {
            throw new IllegalArgumentException("Message content is invalid. Please check your message and try again.");
        }

        Result<ChatRoom> roomResult = chatAuthorizationService.authorizeRoomAccess(
                        dto.getChatRoomId(),
                        dto.getSenderId()
                );
        if (roomResult.isError()) {
            throw new SecurityException("You do not have permission to send messages in this chat room.");
        }

        ChatRoom room = roomResult.getData();

        Result<Void> participantsResult = chatAuthorizationService.authorizeMessageParticipants(
                room,
                dto.getSenderId(),
                dto.getRecipientId()
        );
        if (participantsResult.isError()) {
            throw new SecurityException("Invalid message participants. Please check the recipient.");
        }

        Result<User> senderResult = userService.findById(dto.getSenderId());
        if (senderResult.isError()) {
            throw new IllegalArgumentException("Sender not found. Please try again.");
        }
        
        Result<User> recipientResult = userService.findById(dto.getRecipientId());
        if (recipientResult.isError()) {
            throw new IllegalArgumentException("Recipient not found. Please check the user.");
        }

        User sender = senderResult.getData();
        User recipient = recipientResult.getData();

        requireMessagingAllowed(room, sender, recipient);

        Message saved =
                messageRepository.save(
                        chatMessageMapper.toEntity(dto, sender, recipient)
                );

        chatRoomUpdater.updateLastMessage(room.getId());

        ChatMessageDto result = chatMessageMapper.toDto(saved);
        notificationService.sendMessage(result);
        return result;
    }

    @Transactional
    public void deleteMessage(Long messageId, Long userId) {
        Result<Message> msgResult = chatAuthorizationService.validateMessageOwner(messageId, userId);
        if (msgResult.isError()) {
            throw new SecurityException("You do not have permission to delete this message.");
        }

        // Tombstone instead of DELETE: a sender must not be able to erase a message before it is reported.
        Message msg = msgResult.getData();
        if (msg.isDeletedBySender()) {
            return;
        }
        msg.setDeletedBySenderAt(LocalDateTime.now());
        msg.setIsRead(true);
        messageRepository.save(msg);
        chatRoomUpdater.updateLastMessage(msg.getChatRoomId());
    }

    @Transactional

    public void markMessagesAsRead(Long chatRoomId, Long userId) {
        Result<Void> validationResult = chatAuthorizationService.validateRoomParticipant(chatRoomId, userId);
        if (validationResult.isError()) {
            throw new SecurityException("You do not have permission to access this chat room.");
        }
        messageRepository.markMessagesAsRead(chatRoomId, userId);
    }

    @Transactional(readOnly = true)
    public Page<ChatMessageDto> getChatMessages(Long roomId, Long userId, Pageable pageable) {
        Result<Void> validationResult = chatAuthorizationService.validateRoomParticipant(roomId, userId);
        if (validationResult.isError()) {
            throw new SecurityException("You do not have permission to view messages in this chat room.");
        }
        Page<Message> page = chatRoomHideRepository.findByChatRoomIdAndUserId(roomId, userId)
                .map(hide -> messageRepository.findByChatRoomIdAndCreatedAtAfterOrderByCreatedAtDesc(
                        roomId, hide.getHiddenAt(), pageable))
                .orElseGet(() -> messageRepository.findByChatRoomIdOrderByCreatedAtDesc(roomId, pageable));
        Page<ChatMessageDto> dtos = page.map(chatMessageMapper::toDto);
        enrichOfferMessages(dtos.getContent());
        return dtos;
    }

    @Transactional
    public ChatMessageDto sendInChatOffer(Long senderId, Long roomId, com.serhat.secondhand.chat.dto.SendInChatOfferRequest request) {
        ChatRoom room = chatRoomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("Chat room not found."));

        if (!room.getParticipantIds().contains(senderId)) {
            throw new SecurityException("You are not a participant in this chat room.");
        }

        if (room.getListingId() == null) {
            throw new IllegalArgumentException("Chat room is not associated with a listing.");
        }

        UUID listingId = UUID.fromString(room.getListingId());
        Long recipientId = room.getParticipantIds().stream()
                .filter(id -> !id.equals(senderId))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Recipient not found in chat room."));

        requireMessagingAllowed(room, userService.findById(senderId).getData(),
                userService.findById(recipientId).getData());

        com.serhat.secondhand.offer.dto.CreateOfferRequest offerReq = com.serhat.secondhand.offer.dto.CreateOfferRequest.builder()
                .listingId(listingId)
                .quantity(request.getQuantity() != null ? request.getQuantity() : 1)
                .totalPrice(request.getOfferedPrice())
                .build();

        Result<com.serhat.secondhand.offer.dto.OfferDto> offerResult = offerService.create(senderId, offerReq);
        if (offerResult.isError()) {
            throw new IllegalArgumentException(offerResult.getMessage());
        }

        com.serhat.secondhand.offer.dto.OfferDto offerDto = offerResult.getData();

        User sender = userService.findById(senderId).getData();
        User recipient = userService.findById(recipientId).getData();

        Message msg = new Message();
        msg.setChatRoomId(roomId);
        msg.setSender(sender);
        msg.setRecipient(recipient);
        msg.setMessageType(Message.MessageType.OFFER);
        msg.setOfferId(offerDto.getId());
        msg.setContent("Teklif verildi: " + request.getOfferedPrice() + " TL");
        msg.setIsRead(false);

        Message savedMsg = messageRepository.save(msg);
        chatRoomUpdater.updateLastMessage(roomId);

        ChatMessageDto dto = chatMessageMapper.toDto(savedMsg);
        dto.setListingTitle(offerDto.getListingTitle());
        dto.setOfferPrice(offerDto.getTotalPrice());
        dto.setListingUnitPrice(offerDto.getListingUnitPrice());
        dto.setOfferQuantity(offerDto.getQuantity());
        dto.setOfferStatus(offerDto.getStatus() != null ? offerDto.getStatus().name() : "PENDING");
        dto.setOfferExpiresAt(offerDto.getExpiresAt());

        notificationService.sendMessage(dto);
        return dto;
    }

    /** Loads all offers of a message page in one query. */
    private void enrichOfferMessages(List<ChatMessageDto> messages) {
        Set<UUID> offerIds = messages.stream().map(ChatMessageDto::getOfferId)
                .filter(Objects::nonNull).collect(Collectors.toSet());
        if (offerIds.isEmpty()) return;
        Map<UUID, Offer> offers = offerRepository.findWithListingByIdIn(offerIds).stream()
                .collect(Collectors.toMap(Offer::getId, offer -> offer));
        for (ChatMessageDto dto : messages) {
            Offer offer = dto.getOfferId() == null ? null : offers.get(dto.getOfferId());
            if (offer == null) continue;
            dto.setOfferPrice(offer.getTotalPrice());
            if (offer.getListing() != null) {
                dto.setListingTitle(offer.getListing().getTitle());
                dto.setListingUnitPrice(offer.getListing().getPrice());
            }
            dto.setOfferQuantity(offer.getQuantity());
            dto.setOfferStatus(offer.getStatus() != null ? offer.getStatus().name() : "PENDING");
            dto.setOfferExpiresAt(offer.getExpiresAt());
        }
    }

    @Transactional(readOnly = true)
    public Page<ChatMessageDto> getAllUserMessages(Long userId, Pageable pageable) {
        List<Long> roomIds =
                chatRoomRepository.findRoomIdsByParticipantId(userId);

        if (roomIds.isEmpty()) {
            return Page.empty(pageable);
        }

        return messageRepository
                .findByChatRoomIdInOrderByCreatedAtDesc(roomIds, pageable)
                .map(chatMessageMapper::toDto);
    }

    @Transactional(readOnly = true)

    public Long getTotalUnreadMessageCount(Long userId) {
        return messageRepository.countUnreadMessagesByRecipientId(userId);
    }

    @Transactional
    public void deleteConversation(Long chatRoomId, Long userId) {
        Result<ChatRoom> roomResult = chatAuthorizationService.authorizeRoomAccess(chatRoomId, userId);
        if (roomResult.isError()) {
            throw new SecurityException("You do not have permission to delete this conversation.");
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
