package com.serhat.secondhand.ai.memory.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/** Cleans the short texts kept in a user's memory. */
final class MemoryText {

    /** "ve" and "and" separate items only as whole words, so "seven" or "lavender" stays in one piece. */
    private static final Pattern INTEREST_SEPARATOR = Pattern.compile("[,;&]|\\s(?:ve|and)\\s", Pattern.CASE_INSENSITIVE);

    private MemoryText() {
    }

    static String normalize(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    static String compact(String value) {
        String normalized = normalize(value);
        if (normalized == null) {
            return "";
        }
        return normalized.replaceAll("\\s+", " ").trim();
    }

    static String clamp(String value, int maxChars) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        return trimmed.length() <= maxChars ? trimmed : trimmed.substring(0, maxChars).trim();
    }

    /** Keeps the newest part, because new notes are added at the end. */
    static String keepEnd(String value, int maxChars) {
        if (value == null) {
            return null;
        }
        if (value.length() <= maxChars) {
            return value;
        }
        return value.substring(value.length() - maxChars);
    }

    static String name(String value) {
        String normalized = normalize(value);
        if (normalized == null) {
            return null;
        }
        String trimmed = normalized.replaceAll("\\s+", " ").trim();
        if (trimmed.length() > 60) {
            return trimmed.substring(0, 60).trim();
        }
        return trimmed;
    }

    static String tone(String value) {
        String v = normalize(value);
        if (v == null) {
            return null;
        }
        String lowered = v.toLowerCase(Locale.ROOT);
        if (lowered.contains("formal") || lowered.contains("resmi")) {
            return "Formal";
        }
        if (lowered.contains("serious") || lowered.contains("ciddi")) {
            return "Serious";
        }
        if (lowered.contains("casual")) {
            return "Casual";
        }
        if (lowered.contains("friendly") || lowered.contains("samimi") || lowered.contains("dost")) {
            return "Friendly";
        }
        return v;
    }

    static List<String> splitInterests(String raw) {
        if (raw == null) {
            return List.of();
        }
        String[] parts = INTEREST_SEPARATOR.split(raw);
        List<String> result = new ArrayList<>();
        for (String p : parts) {
            String normalized = normalize(p);
            if (normalized != null && normalized.length() <= 200) {
                result.add(normalized);
            }
        }
        return result;
    }

    /** Trimmed, de-duplicated copy with at most {@code maxItems} items of {@code maxChars} characters. */
    static List<String> boundedList(List<String> items, int maxItems, int maxChars) {
        if (items == null || items.isEmpty()) {
            return new ArrayList<>();
        }
        return items.stream()
                .map(MemoryText::normalize)
                .filter(Objects::nonNull)
                .map(item -> clamp(item, maxChars))
                .filter(Objects::nonNull)
                .distinct()
                .limit(maxItems)
                .collect(Collectors.toCollection(ArrayList::new));
    }
}
