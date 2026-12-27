package com.serhat.secondhand.ai.memory.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.serhat.secondhand.ai.dto.SecondHandProfileDto;
import com.serhat.secondhand.ai.dto.UserMemory;
import com.serhat.secondhand.ai.memory.dto.MemoryExtraction;
import com.serhat.secondhand.ai.util.AiErrorCodes;
import com.serhat.secondhand.core.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Locale;

/** Adds extracted facts to a memory without losing what is already known, and keeps the profile JSON small. */
@Component
@RequiredArgsConstructor
@Slf4j
class MemoryProfileMerger {

    private static final int NOTES_MAX_CHARS = 8000;
    private static final int PROFILE_MAX_CHARS = 1000;

    private final ObjectMapper objectMapper;

    void merge(UserMemory memory, MemoryExtraction extraction) {
        String name = MemoryText.normalize(extraction.name());
        if (name != null && (memory.getUserName() == null || memory.getUserName().isBlank())) {
            memory.setUserName(MemoryText.name(name));
        }

        String tone = MemoryText.normalize(extraction.tone());
        if (tone != null) {
            memory.setPreferredTone(MemoryText.tone(tone));
        }

        if (extraction.interests() != null) {
            for (String interest : extraction.interests()) {
                memory.addPermanentInterest(interest);
            }
        }

        String notes = MemoryText.normalize(extraction.notes());
        if (notes != null) {
            memory.setUserNotes(mergeNotes(memory.getUserNotes(), notes));
        }

        String profileJson = MemoryText.normalize(extraction.secondHandProfileJson());
        if (profileJson != null) {
            memory.setSecondHandProfileJson(mergeSecondHandProfile(memory.getSecondHandProfileJson(), profileJson));
        }

        syncInterestsFromSecondHandProfile(memory);
    }

    /** Profile JSON for a manual edit, cut to {@link #PROFILE_MAX_CHARS} by dropping the last brands, then categories. */
    String toBoundedJson(Long userId, SecondHandProfileDto profile) {
        List<String> categories = MemoryText.boundedList(profile.categories(), 10, 40);
        List<String> brands = MemoryText.boundedList(profile.brands(), 20, 40);
        SecondHandProfileDto.BudgetDto budget = profile.budget() == null ? null : new SecondHandProfileDto.BudgetDto(
                profile.budget().min(),
                profile.budget().max(),
                MemoryText.clamp(MemoryText.normalize(profile.budget().currency()), 10)
        );
        SecondHandProfileDto bounded = new SecondHandProfileDto(categories, brands, budget);
        try {
            String json = objectMapper.writeValueAsString(bounded);
            while (json.length() > PROFILE_MAX_CHARS && !brands.isEmpty()) {
                brands.remove(brands.size() - 1);
                json = objectMapper.writeValueAsString(new SecondHandProfileDto(categories, brands, budget));
            }
            while (json.length() > PROFILE_MAX_CHARS && !categories.isEmpty()) {
                categories.remove(categories.size() - 1);
                json = objectMapper.writeValueAsString(new SecondHandProfileDto(categories, brands, budget));
            }
            if (json.length() > PROFILE_MAX_CHARS) {
                throw new BusinessException(AiErrorCodes.AI_INVALID_REQUEST);
            }
            return json;
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to serialize SecondHandProfileDto for user {}: {}", userId, e.getMessage());
            throw new BusinessException(AiErrorCodes.AI_INVALID_REQUEST);
        }
    }

    private String mergeNotes(String existing, String incoming) {
        String e = MemoryText.normalize(existing);
        String i = MemoryText.normalize(incoming);
        if (i == null) {
            return e;
        }
        if (e == null) {
            return i;
        }
        if (e.equalsIgnoreCase(i)) {
            return e;
        }
        if (e.toLowerCase(Locale.ROOT).contains(i.toLowerCase(Locale.ROOT))) {
            return e;
        }
        String merged = e + "\n" + i;
        return MemoryText.keepEnd(merged, NOTES_MAX_CHARS);
    }

    private String mergeSecondHandProfile(String existingJson, String incomingJson) {
        ObjectNode base = parseObjectOrEmpty(existingJson);
        ObjectNode incoming = parseObjectOrEmpty(incomingJson);

        mergeStringArray(base, incoming, "categories");
        mergeStringArray(base, incoming, "brands");

        JsonNode incomingBudget = incoming.get("budget");
        if (incomingBudget != null && !incomingBudget.isNull()) {
            if (incomingBudget.isObject()) {
                base.set("budget", incomingBudget);
            } else {
                base.put("budget", incomingBudget.asText());
            }
        }

        try {
            return objectMapper.writeValueAsString(base);
        } catch (Exception e) {
            log.error("Failed to serialize merged profile JSON: {}", e.getMessage(), e);
            return base.toString();
        }
    }

    private void syncInterestsFromSecondHandProfile(UserMemory memory) {
        String json = MemoryText.normalize(memory.getSecondHandProfileJson());
        if (json == null) {
            return;
        }
        try {
            JsonNode node = objectMapper.readTree(json);
            if (node == null || !node.isObject()) {
                return;
            }
            JsonNode categories = node.get("categories");
            if (categories != null && categories.isArray()) {
                for (JsonNode item : categories) {
                    String v = MemoryText.normalize(item.asText(null));
                    if (v != null) {
                        memory.addPermanentInterest(v);
                    }
                }
            }
        } catch (Exception e) {
            log.error("Failed to sync interests from profile JSON for user {}: {}", memory.getUserId(), e.getMessage(), e);
        }
    }

    private ObjectNode parseObjectOrEmpty(String json) {
        String normalized = MemoryText.normalize(json);
        if (normalized == null) {
            return objectMapper.createObjectNode();
        }
        try {
            JsonNode node = objectMapper.readTree(normalized);
            if (node != null && node.isObject()) {
                return (ObjectNode) node;
            }
        } catch (Exception e) {
            log.error("Failed to parse JSON object, returning empty object: {}", e.getMessage(), e);
        }
        return objectMapper.createObjectNode();
    }

    private void mergeStringArray(ObjectNode base, ObjectNode incoming, String field) {
        ArrayNode out = objectMapper.createArrayNode();
        addUniqueStrings(out, base.get(field));
        addUniqueStrings(out, incoming.get(field));
        if (out.isEmpty()) {
            base.remove(field);
            return;
        }
        base.set(field, out);
    }

    private void addUniqueStrings(ArrayNode out, JsonNode node) {
        if (node == null || node.isNull()) {
            return;
        }
        if (node.isArray()) {
            for (JsonNode item : node) {
                String v = MemoryText.normalize(item.asText(null));
                if (v != null && v.length() <= 60 && !containsIgnoreCase(out, v)) {
                    out.add(v);
                }
            }
            return;
        }
        String v = MemoryText.normalize(node.asText(null));
        if (v != null && v.length() <= 60 && !containsIgnoreCase(out, v)) {
            out.add(v);
        }
    }

    private boolean containsIgnoreCase(ArrayNode out, String value) {
        for (JsonNode item : out) {
            if (item != null && item.isTextual() && item.asText().equalsIgnoreCase(value)) {
                return true;
            }
        }
        return false;
    }
}
