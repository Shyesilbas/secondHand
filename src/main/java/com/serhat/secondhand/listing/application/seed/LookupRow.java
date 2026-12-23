package com.serhat.secondhand.listing.application.seed;

import com.fasterxml.jackson.databind.JsonNode;
import com.serhat.secondhand.core.seed.SeedKeyNormalizer;
import com.serhat.secondhand.core.seed.SeedValues;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.function.Consumer;

/**
 * One key/label row of a seed file. {@code details} sets the columns beyond id, name and label, and runs on
 * every seed because the file is the truth for them.
 */
public record LookupRow<T>(UUID id, String key, String label, Consumer<T> details) {

    /** Id derived from {@code prefix + key}, the rule every catalog without ids in its file uses. */
    public static <T> LookupRow<T> of(String prefix, String rawKey, String label, Consumer<T> details) {
        String key = SeedKeyNormalizer.toKey(rawKey);
        return new LookupRow<>(SeedValues.stableId(prefix + key), key, label, details);
    }

    public static <T> LookupRow<T> of(String prefix, String rawKey, String label) {
        return of(prefix, rawKey, label, row -> { });
    }

    /** Rows of a plain {@code [{"key": ..., "label": ...}]} array. */
    public static <T> List<LookupRow<T>> listOf(String prefix, JsonNode nodes) {
        List<LookupRow<T>> rows = new ArrayList<>();
        nodes.forEach(node -> rows.add(of(prefix, node.path("key").asText(), node.path("label").asText())));
        return rows;
    }
}
