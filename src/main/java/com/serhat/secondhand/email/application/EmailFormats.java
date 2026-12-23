package com.serhat.secondhand.email.application;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/** Turkish number and date formats of the values passed to email templates. */
public final class EmailFormats {

    private static final String DEFAULT_CURRENCY = "TRY";
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd.MM.yyyy");
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("dd.MM.yyyy HH:mm");
    private static final DateTimeFormatter LONG_DATE_TIME =
            DateTimeFormatter.ofPattern("dd MMMM yyyy, HH:mm", EmailTexts.LOCALE);

    private EmailFormats() {
    }

    /** {@code 1.234,50}; a missing amount prints as zero. */
    public static String amount(BigDecimal value) {
        return String.format(EmailTexts.LOCALE, "%,.2f", value == null ? BigDecimal.ZERO : value);
    }

    /** {@code 1.234,50 TRY}. */
    public static String money(BigDecimal value, String currency) {
        return amount(value) + " " + (currency == null ? DEFAULT_CURRENCY : currency);
    }

    public static String money(BigDecimal value) {
        return money(value, DEFAULT_CURRENCY);
    }

    public static String date(LocalDateTime value) {
        return value == null ? null : DATE.format(value);
    }

    public static String dateTime(LocalDateTime value) {
        return value == null ? null : DATE_TIME.format(value);
    }

    /** {@code 23 Aralık 2026, 14:05}. */
    public static String longDateTime(LocalDateTime value) {
        return value == null ? null : LONG_DATE_TIME.format(value);
    }
}
