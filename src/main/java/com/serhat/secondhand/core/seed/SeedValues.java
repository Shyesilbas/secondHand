package com.serhat.secondhand.core.seed;

import java.nio.charset.StandardCharsets;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.stream.Collectors;

/** Value rules every seed shares: deterministic ids, the {@code source} marker and enum parsing. */
public final class SeedValues {

    /** Fact written from general knowledge, not checked against a source yet. */
    public static final String SOURCE_DRAFT = "claude-draft";
    /** Fact checked against at least one named source. */
    public static final String SOURCE_VERIFIED = "verified";
    private static final List<String> SOURCES = List.of(SOURCE_DRAFT, SOURCE_VERIFIED);

    private SeedValues() {
    }

    /** Same key, same id in every environment. Changing a key orphans the rows and listings that use its id. */
    public static UUID stableId(String naturalKey) {
        return UUID.nameUUIDFromBytes(naturalKey.getBytes(StandardCharsets.UTF_8));
    }

    public static String requireSource(String source, String where) {
        if (source == null || !SOURCES.contains(source)) {
            throw new IllegalArgumentException(where + ": source must be one of " + SOURCES + ", got " + source);
        }
        return source;
    }

    public static String requireText(String value, String field, String where) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(where + ": " + field + " is missing");
        }
        return value.trim();
    }

    /** Null for a blank value, otherwise the constant; an unknown name fails. */
    public static <E extends Enum<E>> E optionalEnum(Class<E> type, String raw, String field, String where) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return Enum.valueOf(type, raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException(where + ": unknown " + field + " '" + raw + "'", e);
        }
    }

    public static <E extends Enum<E>> E requiredEnum(Class<E> type, String raw, String field, String where) {
        return optionalEnum(type, requireText(raw, field, where), field, where);
    }

    /** Case-insensitive match key for names stored in the database. */
    public static String upper(String value) {
        return value == null ? "" : value.toUpperCase(Locale.ROOT);
    }

    /**
     * PostgreSQL {@code uuid[]} literal. Compare with {@code IN (SELECT unnest(CAST(? AS uuid[])))}: the list is then
     * parsed once and hashed, while {@code = ANY(CAST(? AS uuid[]))} parses thousands of ids again for every row.
     */
    public static String uuidArray(Collection<UUID> ids) {
        return ids.stream().map(UUID::toString).collect(Collectors.joining(",", "{", "}"));
    }
}
