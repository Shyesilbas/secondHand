package com.serhat.secondhand.core.util;

import java.util.Locale;

/**
 * Free-text search helpers shared by list filters.
 * <ul>
 *   <li>{@link #normalize}: the UI shortens long ids ({@code c1af1313-d0a...}), so trailing ellipses and a
 *       leading {@code #} are dropped, whitespace collapses and case is ignored.</li>
 *   <li>{@link #fold} and {@link #foldSql}: Turkish letters fold to ASCII on both sides ({@code Yılmaz},
 *       {@code YILMAZ} and {@code yilmaz} all match), using the same table in Java and in SQL
 *       ({@code translate(lower(x), ...)}).</li>
 *   <li>{@link #containsPattern}: a LIKE pattern with {@code %} and {@code _} escaped; JPQL must append
 *       {@link #ESCAPE}.</li>
 * </ul>
 */
public final class SearchText {

    /** Characters folded after lower-casing; U+0307 (the dot Java leaves after lower-casing "İ") is dropped. */
    static final String FOLD_FROM = "ıİIçÇğĞöÖşŞüÜâÂîÎûÛ\u0307";
    static final String FOLD_TO = "iiiccggoossuuaaiiuu";
    /** The fold table for Criteria queries ({@code cb.function("translate", ...)}). */
    public static final String FOLD_FROM_SQL = FOLD_FROM;
    public static final String FOLD_TO_SQL = FOLD_TO;
    public static final char ESCAPE_CHAR = '!';

    /** Append after every {@code LIKE :param} that takes a {@link #containsPattern} value. */
    public static final String ESCAPE = " ESCAPE '" + ESCAPE_CHAR + "'";

    private SearchText() {
    }

    public static String normalize(String raw) {
        if (raw == null) {
            return null;
        }
        String value = raw.strip();
        while (value.endsWith("…") || value.endsWith(".")) {
            value = value.substring(0, value.length() - 1).strip();
        }
        if (value.startsWith("#")) {
            value = value.substring(1).strip();
        }
        value = value.replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
        return value.isEmpty() ? null : value;
    }

    /** {@link #normalize} plus the Turkish fold; null for blank input. */
    public static String fold(String raw) {
        String value = normalize(raw);
        if (value == null) {
            return null;
        }
        StringBuilder out = new StringBuilder(value.length());
        for (char c : value.toCharArray()) {
            int i = FOLD_FROM.indexOf(c);
            if (i < 0) {
                out.append(c);
            } else if (i < FOLD_TO.length()) {
                out.append(FOLD_TO.charAt(i));
            }
        }
        String folded = out.toString().strip();
        return folded.isEmpty() ? null : folded;
    }

    /** {@code %text%} with LIKE wildcards in {@code text} escaped. */
    public static String containsPattern(String text) {
        StringBuilder out = new StringBuilder(text.length() + 2).append('%');
        for (char c : text.toCharArray()) {
            if (c == '%' || c == '_' || c == ESCAPE_CHAR) {
                out.append(ESCAPE_CHAR);
            }
            out.append(c);
        }
        return out.append('%').toString();
    }

    /** JPQL expression that folds {@code path} the same way {@link #fold} folds the query. */
    public static String foldSql(String path) {
        return "cast(function('translate', lower(" + path + "), '" + FOLD_FROM + "', '" + FOLD_TO + "') as String)";
    }

    /** JPQL expression for "first last" of a user path such as {@code u}; null parts become empty. */
    public static String fullNameSql(String userPath) {
        return foldSql("concat(concat(coalesce(" + userPath + ".name, ''), ' '), coalesce(" + userPath + ".surname, ''))");
    }

    /** The input as a positive id when it is only digits, otherwise null. */
    public static Long asLong(String normalized) {
        if (normalized == null || normalized.length() > 18 || !normalized.chars().allMatch(Character::isDigit)) {
            return null;
        }
        long value = Long.parseLong(normalized);
        return value > 0 ? value : null;
    }
}
