package com.serhat.secondhand.ai.memory.service;

import com.serhat.secondhand.ai.dto.UserMemory;
import com.serhat.secondhand.ai.memory.dto.MemoryExtraction;

import java.util.Locale;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Finds the name, tone and interests in the user's own words when the model did not return them. */
final class MemoryHeuristics {

    private static final Pattern NAME_TR_PATTERN = Pattern.compile("\\b(?:adım|benim adım)\\s+([\\p{L}][\\p{L} '-]{1,60})\\b", Pattern.CASE_INSENSITIVE);
    // "I am" is left out: it also starts ordinary sentences such as "I am looking for a phone".
    private static final Pattern NAME_EN_PATTERN = Pattern.compile("\\bmy name is\\s+([\\p{L}][\\p{L} '-]{1,60})\\b", Pattern.CASE_INSENSITIVE);

    private static final Pattern TONE_TR_PATTERN = Pattern.compile("\\b(?:resmi|samimi|dostça|ciddi)\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern TONE_EN_PATTERN = Pattern.compile("\\b(?:formal|friendly|casual|serious)\\b", Pattern.CASE_INSENSITIVE);

    private static final Pattern INTERESTS_TR_PATTERN = Pattern.compile("\\b(?:ilgi alanlarım|ilgilerim|hobilerim|hobi|seviyorum)\\s*[:\\-]?\\s*([^\\.\\n]{3,200})", Pattern.CASE_INSENSITIVE);
    private static final Pattern INTERESTS_EN_PATTERN = Pattern.compile("\\b(?:i like|my interests are|i'm interested in|my hobbies are)\\s*[:\\-]?\\s*([^\\.\\n]{3,200})", Pattern.CASE_INSENSITIVE);

    private MemoryHeuristics() {
    }

    static void fillMissing(UserMemory memory, MemoryExtraction extraction, String userMessage) {
        boolean missingName = extraction == null || MemoryText.normalize(extraction.name()) == null;
        boolean missingTone = extraction == null || MemoryText.normalize(extraction.tone()) == null;
        boolean missingInterests = extraction == null || extraction.interests() == null || extraction.interests().isEmpty();

        if (missingName) {
            applyNameHeuristics(memory, userMessage);
        }
        if (missingTone) {
            applyToneHeuristics(memory, userMessage);
        }
        if (missingInterests) {
            applyInterestHeuristics(memory, userMessage);
        }
    }

    private static void applyNameHeuristics(UserMemory memory, String userMessage) {
        if (memory.getUserName() != null) {
            return;
        }
        extractFirstGroup(NAME_TR_PATTERN, userMessage).or(() -> extractFirstGroup(NAME_EN_PATTERN, userMessage))
                .map(MemoryText::name)
                .ifPresent(memory::setUserName);
    }

    private static void applyToneHeuristics(UserMemory memory, String userMessage) {
        if (userMessage == null) {
            return;
        }
        String lowered = userMessage.toLowerCase(Locale.ROOT);
        if (TONE_TR_PATTERN.matcher(lowered).find()) {
            if (lowered.contains("resmi") || lowered.contains("ciddi")) {
                memory.setPreferredTone("Formal");
            } else {
                memory.setPreferredTone("Friendly");
            }
            return;
        }
        if (TONE_EN_PATTERN.matcher(lowered).find()) {
            if (lowered.contains("formal") || lowered.contains("serious")) {
                memory.setPreferredTone("Formal");
            } else {
                memory.setPreferredTone("Friendly");
            }
        }
    }

    private static void applyInterestHeuristics(UserMemory memory, String userMessage) {
        extractFirstGroup(INTERESTS_TR_PATTERN, userMessage).or(() -> extractFirstGroup(INTERESTS_EN_PATTERN, userMessage))
                .map(MemoryText::splitInterests)
                .ifPresent(interests -> interests.forEach(memory::addPermanentInterest));
    }

    private static Optional<String> extractFirstGroup(Pattern pattern, String text) {
        if (text == null) {
            return Optional.empty();
        }
        Matcher m = pattern.matcher(text);
        if (!m.find()) {
            return Optional.empty();
        }
        return Optional.ofNullable(MemoryText.normalize(m.group(1)));
    }
}
