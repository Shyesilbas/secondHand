package com.serhat.secondhand.ai.memory.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.serhat.secondhand.ai.dto.SecondHandProfileDto;
import com.serhat.secondhand.ai.dto.UserMemory;
import com.serhat.secondhand.ai.dto.UserMemoryDto;
import com.serhat.secondhand.ai.memory.ChatMessage;
import com.serhat.secondhand.ai.memory.ChatRole;
import com.serhat.secondhand.ai.memory.dto.MemoryExtraction;
import com.serhat.secondhand.ai.memory.repository.ChatMessageRepository;
import com.serhat.secondhand.ai.memory.repository.UserMemoryRepository;
import com.serhat.secondhand.ai.util.AiErrorCodes;
import com.serhat.secondhand.ai.util.PromptSanitizer;
import com.serhat.secondhand.core.exception.BusinessException;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Reads and writes what Aura remembers about a user. {@link MemoryExtractor} finds new facts,
 * {@link MemoryHeuristics} fills the gaps and {@link MemoryProfileMerger} adds them to the record.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class MemoryService {

    private static final String DEFAULT_TONE = "Friendly";
    private static final int MEMORY_UPDATE_EVERY_N_USER_MESSAGES = 3;
    private static final int MIN_MESSAGE_LENGTH_FOR_MEMORY_UPDATE = 10;
    private static final Pattern MEMORY_TRIGGER_KEYWORDS = Pattern.compile("\\b(adım|bütçem|arıyorum|satıyorum|konumum|telefonum)\\b", Pattern.CASE_INSENSITIVE);

    private final UserMemoryRepository userMemoryRepository;
    private final ChatMessageRepository chatMessageRepository;
    private final MemoryConversationService memoryConversationService;
    private final MemoryExtractor memoryExtractor;
    private final MemoryProfileMerger memoryProfileMerger;
    private final ObjectMapper objectMapper;

    @Transactional
    public UserMemory getOrCreate(Long userId) {
        return userMemoryRepository.findById(userId).orElseGet(() -> userMemoryRepository.save(new UserMemory(userId, DEFAULT_TONE)));
    }

    @Transactional
    public void storeMessage(Long userId, ChatRole role, String message) {
        chatMessageRepository.save(new ChatMessage(userId, role, MemoryText.normalize(message), Instant.now()));
    }

    @Async("taskExecutor")
    public void updateMemoryFromInteraction(Long userId, String userMessage, String assistantAnswer) {
        try {
            updateMemoryFromInteractionInternal(userId, userMessage, assistantAnswer);
        } catch (Exception e) {
            log.error("Failed to update memory for user {}: {}", userId, e.getMessage(), e);
        }
    }

    public boolean shouldUpdateMemory(Long userId, String userMessage) {
        if (userId == null) {
            return false;
        }
        long userMessageCount = chatMessageRepository.countByUserIdAndRole(userId, ChatRole.USER);
        if (userMessageCount > 0 && userMessageCount % MEMORY_UPDATE_EVERY_N_USER_MESSAGES == 0) {
            return true;
        }
        String normalized = MemoryText.normalize(userMessage);
        if (normalized == null || normalized.length() < MIN_MESSAGE_LENGTH_FOR_MEMORY_UPDATE) {
            return false;
        }
        return MEMORY_TRIGGER_KEYWORDS.matcher(normalized).find();
    }

    @Transactional
    public void refreshSummary(Long userId) {
        UserMemory memory = getOrCreate(userId);
        memoryConversationService.refreshSummary(userId, memory);
    }

    /** Son mesajları modele taşınacak kısa transkript olarak döner (henüz kaydedilmemiş tur hariç). */
    public String buildRecentConversationBlock(Long userId) {
        return memoryConversationService.buildRecentConversationBlock(userId);
    }

    @Transactional
    public void clearConversationHistory(Long userId) {
        chatMessageRepository.deleteByUserId(userId);
        userMemoryRepository.findById(userId).ifPresent(memory -> {
            memory.setSummaryOfPastConversations(null);
            userMemoryRepository.save(memory);
        });
    }

    @Transactional
    public void deleteMemory(Long userId) {
        chatMessageRepository.deleteByUserId(userId);
        userMemoryRepository.deleteById(userId);
    }

    public String buildMemoryData(UserMemory memory) {
        String name = PromptSanitizer.escapeUntrustedText(
                PromptSanitizer.truncate(Optional.ofNullable(memory.getUserName()).orElse("Unknown"), 60));
        String tone = PromptSanitizer.escapeUntrustedText(
                PromptSanitizer.truncate(Optional.ofNullable(memory.getPreferredTone()).orElse(DEFAULT_TONE), 30));
        String interests = memory.getPermanentInterests() == null || memory.getPermanentInterests().isEmpty()
                ? "[]"
                : PromptSanitizer.escapeUntrustedText(
                        PromptSanitizer.truncate(memory.getPermanentInterests().toString(), 600));
        String summary = PromptSanitizer.escapeUntrustedText(
                PromptSanitizer.truncate(Optional.ofNullable(memory.getSummaryOfPastConversations()).orElse(""), 1200));
        String notes = PromptSanitizer.escapeUntrustedText(
                PromptSanitizer.truncate(Optional.ofNullable(memory.getUserNotes()).orElse(""), 500));
        String secondHandProfileJson = PromptSanitizer.escapeUntrustedText(
                PromptSanitizer.truncate(Optional.ofNullable(memory.getSecondHandProfileJson()).orElse("{}"), 1000));

        return """
                userId=%s
                userName=%s
                preferredTone=%s
                permanentInterests=%s
                summaryOfPastConversations=%s
                notes=%s
                secondHandProfileJson=%s
                """.formatted(memory.getUserId(), name, tone, interests, summary, notes, secondHandProfileJson);
    }

    public boolean isIntroductionMode(UserMemory memory) {
        return (memory.getUserName() == null || memory.getUserName().isBlank())
                && (memory.getSummaryOfPastConversations() == null || memory.getSummaryOfPastConversations().isBlank());
    }

    /** Not transactional on purpose: the extraction call would hold a database connection while it waits. */
    void updateMemoryFromInteractionInternal(Long userId, String userMessage, String assistantAnswer) {
        UserMemory memory = getOrCreate(userId);
        MemoryExtraction extraction = memoryExtractor.extract(
                userId, buildMemoryData(memory), userMessage, assistantAnswer);
        memoryProfileMerger.merge(memory, extraction);
        MemoryHeuristics.fillMissing(memory, extraction, userMessage);
        userMemoryRepository.save(memory);
        refreshSummary(userId);
    }

    public UserMemoryDto getMemoryDto(Long userId) {
        UserMemory memory = getOrCreate(userId);
        SecondHandProfileDto profileDto = null;
        String json = memory.getSecondHandProfileJson();
        if (json != null && !json.isBlank()) {
            try {
                profileDto = objectMapper.readValue(json, SecondHandProfileDto.class);
            } catch (Exception e) {
                log.warn("Failed to parse secondHandProfileJson for user {}: {}", userId, e.getMessage());
            }
        }
        if (profileDto == null) {
            profileDto = new SecondHandProfileDto(new ArrayList<>(), new ArrayList<>(), null);
        }
        return new UserMemoryDto(
            memory.getUserName(),
            memory.getPreferredTone(),
            new ArrayList<>(memory.getPermanentInterests()),
            memory.getUserNotes(),
            profileDto
        );
    }

    @Transactional
    public void updateMemory(Long userId, UserMemoryDto dto) {
        if (dto == null) {
            throw new BusinessException(AiErrorCodes.AI_INVALID_REQUEST);
        }
        UserMemory memory = getOrCreate(userId);
        memory.setUserName(MemoryText.name(dto.userName()));
        memory.setPreferredTone(MemoryText.tone(dto.preferredTone()));
        memory.setPermanentInterests(MemoryText.boundedList(dto.permanentInterests(), 20, 60));
        memory.setUserNotes(MemoryText.clamp(MemoryText.normalize(dto.userNotes()), 500));

        if (dto.secondHandProfile() != null) {
            memory.setSecondHandProfileJson(memoryProfileMerger.toBoundedJson(userId, dto.secondHandProfile()));
        }
        userMemoryRepository.save(memory);
    }
}
