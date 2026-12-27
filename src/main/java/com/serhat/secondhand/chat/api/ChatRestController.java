package com.serhat.secondhand.chat.api;

import com.serhat.secondhand.core.dto.PageRequests;
import com.serhat.secondhand.chat.application.ChatMessageService;
import com.serhat.secondhand.chat.application.ChatRoomService;
import com.serhat.secondhand.chat.dto.ChatMessageDto;
import com.serhat.secondhand.chat.dto.ChatRoomDto;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/chats")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Chat Rest", description = "Chat Rest operations")
public class ChatRestController {
    
    private final ChatRoomService chatRoomService;
    private final ChatMessageService chatMessageService;
    


    private static final int MAX_ROOM_PAGE_SIZE = 50;

    @GetMapping("/rooms/user")
    public ResponseEntity<Page<ChatRoomDto>> getUserChatRooms(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_ROOM_PAGE_SIZE));
        Page<ChatRoomDto> chatRooms = chatRoomService.getUserChatRooms(currentUser.id(), pageable);
        log.debug("Returning {} of {} chat rooms for user {}", chatRooms.getNumberOfElements(),
                chatRooms.getTotalElements(), currentUser.id());
        return ResponseEntity.ok(chatRooms);
    }

    @PostMapping("/rooms/direct")
    public ResponseEntity<ChatRoomDto> createOrGetDirectChat(
            @RequestParam Long userId2,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.info("Creating or getting direct chat between users: {} and {}", currentUser.id(), userId2);
        ChatRoomDto chatRoom = chatRoomService.createOrGetDirectChat(currentUser.id(), userId2);
        return ResponseEntity.ok(chatRoom);
    }

    @PostMapping("/rooms/listing/{listing-id}")
    public ResponseEntity<ChatRoomDto> createOrGetListingChat(
            @PathVariable("listing-id") String listingId,
            @RequestParam(required = false) String listingTitle, // ignored: the room is named from the stored listing
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.info("Creating or getting listing chat - listingId: {}, userId: {}", listingId, currentUser.id());
        ChatRoomDto chatRoom = chatRoomService.createOrGetListingChat(currentUser.id(), listingId);
        return ResponseEntity.ok(chatRoom);
    }
    


    @PostMapping("/messages")
    public ResponseEntity<ChatMessageDto> sendMessage(
            @Valid @RequestBody ChatMessageDto messageDto,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        // Mesaj sahteciliğini engellemek için sender daima kimlik doğrulanmış kullanıcıdan alınır;
        // istekte gelen senderId değeri yok sayılır.
        if (currentUser == null) {
            return ResponseEntity.status(401).build();
        }
        messageDto.setSenderId(currentUser.id());
        log.info("Sending message - sender: {}, room: {}",
                currentUser.id(), messageDto.getChatRoomId());
        ChatMessageDto sentMessage = chatMessageService.sendMessage(messageDto);
        return ResponseEntity.ok(sentMessage);
    }

    @GetMapping("/rooms/{chat-room-id}/messages")
    public ResponseEntity<Page<ChatMessageDto>> getChatMessages(
            @PathVariable("chat-room-id") Long chatRoomId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.debug("Getting messages for chat room: {} (page: {}, size: {}) for user: {}", chatRoomId, page, size, currentUser.id());

        Pageable pageable = PageRequests.of(page, size);
        Page<ChatMessageDto> messages = chatMessageService.getChatMessages(chatRoomId, currentUser.id(), pageable);
        
        log.debug("Returning {} messages for chat room {} (total: {})",
                messages.getContent().size(), chatRoomId, messages.getTotalElements());
        return ResponseEntity.ok(messages);
    }

    @PutMapping("/rooms/{chat-room-id}/messages/read")
    public ResponseEntity<Void> markMessagesAsRead(
            @PathVariable("chat-room-id") Long chatRoomId, 
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.info("Marking messages as read - room: {}, userId: {}", chatRoomId, currentUser.id());
        chatMessageService.markMessagesAsRead(chatRoomId, currentUser.id());
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/rooms/{chat-room-id}")
    public ResponseEntity<Void> deleteConversation(
            @PathVariable("chat-room-id") Long chatRoomId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.info("Deleting conversation - roomId: {}, userId: {}", chatRoomId, currentUser.id());
        chatRoomService.deleteConversation(chatRoomId, currentUser.id());
        return ResponseEntity.ok().build();
    }
    
    @DeleteMapping("/messages/{message-id}")
    public ResponseEntity<Void> deleteMessage(
            @PathVariable("message-id") Long messageId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.info("Deleting message - messageId: {}, userId: {}", messageId, currentUser.id());
        chatMessageService.deleteMessage(messageId, currentUser.id());
        return ResponseEntity.ok().build();
    }
}
