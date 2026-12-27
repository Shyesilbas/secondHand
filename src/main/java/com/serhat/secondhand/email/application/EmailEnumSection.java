package com.serhat.secondhand.email.application;

import com.serhat.secondhand.core.application.EnumSection;
import com.serhat.secondhand.core.util.EnumOptions;
import com.serhat.secondhand.email.domain.entity.enums.EmailType;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

/** Email types, labelled from their names. */
@Component
class EmailEnumSection implements EnumSection {

    @Override
    public Map<String, Object> entries() {
        return Map.of("emailTypes", EnumOptions.of(EmailType.values(), type -> titleCase(type.name())));
    }

    /** {@code PAYMENT_RECEIPT} becomes {@code Payment Receipt}. */
    private static String titleCase(String enumName) {
        return Arrays.stream(enumName.toLowerCase(Locale.ROOT).split("_"))
                .filter(word -> !word.isEmpty())
                .map(word -> Character.toUpperCase(word.charAt(0)) + word.substring(1))
                .collect(Collectors.joining(" "));
    }
}
