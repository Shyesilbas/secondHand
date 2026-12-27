package com.serhat.secondhand.chat.repository.projection;

public record RoomUnreadCount(Long chatRoomId, long unreadCount) {
}
