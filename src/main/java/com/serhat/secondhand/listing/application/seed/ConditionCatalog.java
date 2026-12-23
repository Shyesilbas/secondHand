package com.serhat.secondhand.listing.application.seed;

import com.fasterxml.jackson.databind.JsonNode;
import com.serhat.secondhand.core.seed.SeedJsonReader;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Item conditions shared by the verticals that store them as catalog rows. {@code data/common/conditions.json}
 * holds every key with its label; a vertical's own file only lists the keys it offers, in picker order.
 */
@Component
@RequiredArgsConstructor
public class ConditionCatalog {

    private static final String PATH = "data/common/conditions.json";

    private final SeedJsonReader json;

    public <T> List<LookupRow<T>> rows(String idPrefix, JsonNode keys, String where) {
        Map<String, String> labels = new HashMap<>();
        for (JsonNode node : json.tree(PATH)) {
            labels.put(node.path("key").asText(), node.path("label").asText());
        }
        List<LookupRow<T>> rows = new ArrayList<>();
        for (JsonNode key : keys) {
            String label = labels.get(key.asText());
            if (label == null) {
                throw new IllegalStateException(where + ": condition " + key.asText() + " is not defined in " + PATH);
            }
            rows.add(LookupRow.of(idPrefix, key.asText(), label));
        }
        return rows;
    }
}
