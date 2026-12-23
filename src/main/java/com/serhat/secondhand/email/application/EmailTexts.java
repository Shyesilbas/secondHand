package com.serhat.secondhand.email.application;

import lombok.RequiredArgsConstructor;
import org.springframework.context.MessageSource;
import org.springframework.stereotype.Component;

import java.util.Locale;

/**
 * Reads {@code templates/emails/texts.properties}. Emails are Turkish only, so the text never depends
 * on the locale of the request that triggered it. A missing key throws.
 */
@Component
@RequiredArgsConstructor
public class EmailTexts {

    public static final Locale LOCALE = Locale.forLanguageTag("tr-TR");

    private final MessageSource messageSource;

    public String subject(EmailTemplate template, Object... args) {
        return messageSource.getMessage("email." + template.name() + ".subject", args, LOCALE);
    }

    /** Display name of an enum value, for example {@code label("transaction", ITEM_PURCHASE)}. */
    public String label(String group, Enum<?> value) {
        return messageSource.getMessage("label." + group + "." + value.name(), null, LOCALE);
    }
}
