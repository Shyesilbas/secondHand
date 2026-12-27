package com.serhat.secondhand.listing.application.catalog;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Row building shared by the {@link CatalogSection}s: sorting, de-duplication and cache-safe value types. */
final class CatalogRows {

    private CatalogRows() {
    }

    static <T> List<Map<String, Object>> simple(
            List<T> items,
            Function<T, Object> idExtractor,
            Function<T, String> nameExtractor,
            Function<T, String> labelExtractor) {
        List<Map<String, Object>> raw = items.stream()
                .sorted(Comparator.comparing(t -> Optional.ofNullable(labelExtractor.apply(t)).orElse(""), String.CASE_INSENSITIVE_ORDER))
                .map(item -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", idExtractor.apply(item));
                    String name = nameExtractor.apply(item);
                    map.put("name", name);
                    map.put("label", Optional.ofNullable(labelExtractor.apply(item)).filter(l -> !l.isBlank()).orElse(name));
                    return map;
                })
                .collect(Collectors.toCollection(ArrayList::new));
        return uniqueByName(raw);
    }

    static String nameKey(Map<String, Object> item) {
        Object val = item.get("name") != null ? item.get("name") : item.get("label");
        if (val == null) return "";
        String s = String.valueOf(val).trim().toUpperCase(Locale.ROOT);
        return "NULL".equals(s) ? "" : s;
    }

    static List<Map<String, Object>> uniqueBy(
            List<Map<String, Object>> items,
            Function<Map<String, Object>, String> keyExtractor) {
        if (items == null || items.isEmpty()) return new ArrayList<>();
        Map<String, Map<String, Object>> uniqueMap = new LinkedHashMap<>();
        for (Map<String, Object> item : items) {
            String key = keyExtractor.apply(item);
            if (key == null || key.isBlank() || "NULL".equalsIgnoreCase(key)) continue;

            if (!uniqueMap.containsKey(key)) {
                uniqueMap.put(key, item);
            } else {
                // If existing item has raw key as label but new item has localized label, replace it.
                Map<String, Object> existing = uniqueMap.get(key);
                String existingLabel = String.valueOf(existing.get("label"));
                String newLabel = String.valueOf(item.get("label"));
                String rawName = nameKey(item);
                if (existingLabel.equalsIgnoreCase(rawName) && !newLabel.equalsIgnoreCase(rawName)) {
                    uniqueMap.put(key, item);
                }
            }
        }
        return new ArrayList<>(uniqueMap.values());
    }

    static List<Map<String, Object>> uniqueByName(List<Map<String, Object>> items) {
        return uniqueBy(items, CatalogRows::nameKey);
    }

    /**
     * Converts Hibernate PersistentCollections, immutable JDK collections, and Enum values
     * into plain mutable ArrayList/LinkedHashMap/String values compatible with CacheConfig's Jackson typing.
     */
    static List<Object> plainList(Collection<?> source) {
        if (source == null || source.isEmpty()) {
            return new ArrayList<>();
        }
        List<Object> result = new ArrayList<>(source.size());
        for (Object item : source) {
            result.add(plainValue(item));
        }
        return result;
    }

    static Map<String, Object> plainMap(Map<?, ?> source) {
        if (source == null || source.isEmpty()) {
            return new LinkedHashMap<>();
        }
        Map<String, Object> result = new LinkedHashMap<>(source.size());
        for (Map.Entry<?, ?> entry : source.entrySet()) {
            Object rawKey = entry.getKey();
            String key = rawKey instanceof Enum<?> e ? e.name() : String.valueOf(rawKey);
            result.put(key, plainValue(entry.getValue()));
        }
        return result;
    }

    private static Object plainValue(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Enum<?> e) {
            return e.name();
        }
        if (value instanceof Collection<?> col) {
            return plainList(col);
        }
        if (value instanceof Map<?, ?> map) {
            return plainMap(map);
        }
        return value;
    }
}
