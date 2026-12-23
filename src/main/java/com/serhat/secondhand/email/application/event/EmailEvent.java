package com.serhat.secondhand.email.application.event;

import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.user.domain.entity.User;

import java.util.List;
import java.util.Map;

/**
 * An email to send.
 *
 * @param data        what the template shows: a class in {@code event.model} or a map
 * @param subjectArgs values for the {@code {0}} placeholders of the subject, if it has any
 */
public record EmailEvent(EmailTemplate template, User recipient, Object data, List<Object> subjectArgs) {

    public static EmailEvent of(EmailTemplate template, User recipient) {
        return of(template, recipient, Map.of());
    }

    public static EmailEvent of(EmailTemplate template, User recipient, Object data, Object... subjectArgs) {
        return new EmailEvent(template, recipient, data, List.of(subjectArgs));
    }
}
