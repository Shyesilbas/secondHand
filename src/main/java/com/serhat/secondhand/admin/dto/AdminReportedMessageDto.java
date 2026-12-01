package com.serhat.secondhand.admin.dto;

import java.time.LocalDateTime;

public record AdminReportedMessageDto(
        Long id,
        String content,
        Long senderId,
        String senderEmail,
        LocalDateTime sentAt,
        boolean removedByModeration
) {
}
