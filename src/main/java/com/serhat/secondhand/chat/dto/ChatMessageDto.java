package com.serhat.secondhand.chat.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.math.BigDecimal;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChatMessageDto {

    private Long id;
    private Long chatRoomId;
    private Long senderId;
    private Long recipientId;
    private String content;
    private String messageType;
    private UUID offerId;
    private String listingTitle;
    private BigDecimal offerPrice;
    private BigDecimal listingUnitPrice;
    private Integer offerQuantity;
    private String offerStatus;
    private LocalDateTime offerExpiresAt;
    private Boolean read;
    private boolean removedByModeration;
    private boolean deletedBySender;
    private LocalDateTime createdAt;
}
