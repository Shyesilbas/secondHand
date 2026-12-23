package com.serhat.secondhand.email.application.event;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.serhat.secondhand.email.application.EmailTexts;
import com.serhat.secondhand.email.application.kafka.EmailKafkaProducer;
import com.serhat.secondhand.email.contract.MailDispatchKafkaEvent;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Component
@RequiredArgsConstructor
@Slf4j
public class EmailEventPublisher {

    private final EmailKafkaProducer emailKafkaProducer;
    private final ObjectMapper objectMapper;
    private final EmailTexts emailTexts;

    /** Every template can use {@code userName}, the recipient's first name. */
    public void publish(EmailEvent event) {
        User recipient = event.recipient();
        if (recipient == null) {
            log.warn("Skipping {} email: no recipient", event.template());
            return;
        }
        Map<String, Object> variables =
                new HashMap<>(objectMapper.convertValue(event.data(), new TypeReference<Map<String, Object>>() {}));
        variables.put("userName", recipient.getName());

        emailKafkaProducer.sendMailDispatch(new MailDispatchKafkaEvent(
                UUID.randomUUID(),
                recipient.getId(),
                recipient.getEmail(),
                emailTexts.subject(event.template(), event.subjectArgs().toArray()),
                event.template(),
                variables,
                LocalDateTime.now()));
    }
}
