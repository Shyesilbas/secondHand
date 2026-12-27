package com.serhat.secondhand.chat.application;

import com.serhat.secondhand.chat.dto.ChatMessageDto;
import com.serhat.secondhand.chat.entity.ChatRoom;
import com.serhat.secondhand.chat.entity.Message;
import com.serhat.secondhand.chat.mapper.ChatMessageMapper;
import com.serhat.secondhand.chat.notification.ChatNotificationService;
import com.serhat.secondhand.chat.repository.ChatRoomHideRepository;
import com.serhat.secondhand.chat.repository.MessageRepository;
import com.serhat.secondhand.chat.util.ChatErrorCodes;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.offer.entity.Offer;
import com.serhat.secondhand.offer.repository.OfferRepository;
import com.serhat.secondhand.user.application.UserService;
import com.serhat.secondhand.user.application.UserRestrictionService;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Messages inside a room: sending, reading, deleting and the unread count. */
@Service
@RequiredArgsConstructor
public class ChatMessageService {

    private final UserRestrictionService userRestrictionService;
    private final MessageRepository messageRepository;
    private final ChatRoomHideRepository chatRoomHideRepository;
    private final OfferRepository offerRepository;
    private final UserService userService;
    private final ChatAuthorizationService chatAuthorizationService;
    private final ChatMessagingPolicy messagingPolicy;
    private final ChatMessageMapper chatMessageMapper;
    private final ChatRoomUpdater chatRoomUpdater;
    private final ChatNotificationService notificationService;

    @Transactional
    public ChatMessageDto sendMessage(ChatMessageDto dto) {
        userRestrictionService.require(dto.getSenderId(), RestrictedAction.SEND_MESSAGE);

        Result<Void> contentResult = chatAuthorizationService.validateMessageContent(dto.getContent());
        if (contentResult.isError()) {
            throw ChatAuthorizationService.toBusinessException(contentResult, ChatErrorCodes.INVALID_MESSAGE_CONTENT);
        }

        Result<ChatRoom> roomResult = chatAuthorizationService.authorizeRoomAccess(
                        dto.getChatRoomId(),
                        dto.getSenderId()
                );
        if (roomResult.isError()) {
            throw ChatAuthorizationService.toBusinessException(roomResult, ChatErrorCodes.ACCESS_DENIED);
        }

        ChatRoom room = roomResult.getData();

        Result<Void> participantsResult = chatAuthorizationService.authorizeMessageParticipants(
                room,
                dto.getSenderId(),
                dto.getRecipientId()
        );
        if (participantsResult.isError()) {
            throw ChatAuthorizationService.toBusinessException(participantsResult, ChatErrorCodes.ACCESS_DENIED);
        }

        Result<User> senderResult = userService.findById(dto.getSenderId());
        if (senderResult.isError()) {
            throw new BusinessException(ChatErrorCodes.SENDER_USER_NOT_FOUND);
        }

        Result<User> recipientResult = userService.findById(dto.getRecipientId());
        if (recipientResult.isError()) {
            throw new BusinessException(ChatErrorCodes.RECIPIENT_USER_NOT_FOUND);
        }

        User sender = senderResult.getData();
        User recipient = recipientResult.getData();

        messagingPolicy.requireAllowed(room, sender, recipient);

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
            throw ChatAuthorizationService.toBusinessException(msgResult, ChatErrorCodes.ACCESS_DENIED);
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
            throw ChatAuthorizationService.toBusinessException(validationResult, ChatErrorCodes.ACCESS_DENIED);
        }
        messageRepository.markMessagesAsRead(chatRoomId, userId);
    }

    @Transactional(readOnly = true)
    public Page<ChatMessageDto> getChatMessages(Long roomId, Long userId, Pageable pageable) {
        Result<Void> validationResult = chatAuthorizationService.validateRoomParticipant(roomId, userId);
        if (validationResult.isError()) {
            throw ChatAuthorizationService.toBusinessException(validationResult, ChatErrorCodes.ACCESS_DENIED);
        }
        Page<Message> page = chatRoomHideRepository.findByChatRoomIdAndUserId(roomId, userId)
                .map(hide -> messageRepository.findByChatRoomIdAndCreatedAtAfterOrderByCreatedAtDesc(
                        roomId, hide.getHiddenAt(), pageable))
                .orElseGet(() -> messageRepository.findByChatRoomIdOrderByCreatedAtDesc(roomId, pageable));
        Page<ChatMessageDto> dtos = page.map(chatMessageMapper::toDto);
        enrichOfferMessages(dtos.getContent());
        return dtos;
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
    public Long getTotalUnreadMessageCount(Long userId) {
        return messageRepository.countUnreadMessagesByRecipientId(userId);
    }
}
