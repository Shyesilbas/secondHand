package com.serhat.secondhand.email.contract;

import com.serhat.secondhand.email.application.EmailTemplate;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

/** Payload of {@code mail.dispatch.v1}: which template to render, for whom and with which values. */
public record MailDispatchKafkaEvent(
        UUID eventId,
        Long recipientUserId,
        String recipientEmail,
        String subject,
        EmailTemplate template,
        Map<String, Object> templateVariables,
        LocalDateTime createdAt
) {
}
