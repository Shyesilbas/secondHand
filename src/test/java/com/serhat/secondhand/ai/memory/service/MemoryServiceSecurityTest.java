package com.serhat.secondhand.ai.memory.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.serhat.secondhand.ai.application.GeminiClient;
import com.serhat.secondhand.ai.dto.SecondHandProfileDto;
import com.serhat.secondhand.ai.dto.UserMemory;
import com.serhat.secondhand.ai.dto.UserMemoryDto;
import com.serhat.secondhand.ai.memory.repository.ChatMessageRepository;
import com.serhat.secondhand.ai.memory.repository.UserMemoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MemoryServiceSecurityTest {

    @Mock
    private UserMemoryRepository userMemoryRepository;

    @Mock
    private ChatMessageRepository chatMessageRepository;

    @Mock
    private GeminiClient geminiClient;

    @Mock
    private MemoryConversationService memoryConversationService;

    private MemoryService memoryService;

    @BeforeEach
    void setUp() {
        ObjectMapper objectMapper = new ObjectMapper();
        memoryService = new MemoryService(
                userMemoryRepository,
                chatMessageRepository,
                memoryConversationService,
                new MemoryExtractor(geminiClient, objectMapper),
                new MemoryProfileMerger(objectMapper),
                objectMapper
        );
    }

    @Test
    void updateMemoryAndRemoveInterestDoNotTriggerLlmSummaryRefreshAndClampFields() {
        UserMemory memory = new UserMemory(9L, "Friendly");
        when(userMemoryRepository.findById(9L)).thenReturn(Optional.of(memory));
        when(userMemoryRepository.save(any(UserMemory.class))).thenAnswer(inv -> inv.getArgument(0));

        List<String> tooManyInterests = new ArrayList<>();
        for (int i = 0; i < 30; i++) {
            tooManyInterests.add("interest-" + i + "-" + "x".repeat(80));
        }
        List<String> tooManyBrands = new ArrayList<>();
        for (int i = 0; i < 30; i++) {
            tooManyBrands.add("BrandVeryLongName-" + i + "-" + "y".repeat(40));
        }

        UserMemoryDto dto = new UserMemoryDto(
                "A".repeat(150),
                "formal",
                tooManyInterests,
                "N".repeat(1200),
                new SecondHandProfileDto(
                        List.of("Electronics", "Automobile"),
                        tooManyBrands,
                        new SecondHandProfileDto.BudgetDto(BigDecimal.TEN, BigDecimal.valueOf(50000), "TRY")
                )
        );

        memoryService.updateMemory(9L, dto);

        assertThat(memory.getUserName()).hasSize(60);
        assertThat(memory.getUserNotes()).hasSize(500);
        assertThat(memory.getPermanentInterests()).hasSize(20);
        assertThat(memory.getPermanentInterests()).allSatisfy(item -> assertThat(item.length()).isLessThanOrEqualTo(60));
        assertThat(memory.getSecondHandProfileJson()).hasSizeLessThanOrEqualTo(1000);

        verify(userMemoryRepository).save(memory);
        verifyNoInteractions(geminiClient, memoryConversationService);
    }

    @Test
    void extractedFactsAreAddedToWhatIsAlreadyKnown() {
        UserMemory memory = new UserMemory(9L, "Friendly");
        memory.setUserName("Deniz");
        memory.setUserNotes("Istanbul'da oturuyor");
        memory.setSecondHandProfileJson("{\"brands\":[\"Apple\"]}");
        when(userMemoryRepository.findById(9L)).thenReturn(Optional.of(memory));
        when(geminiClient.generateJsonForMemory(any())).thenReturn("""
                ```json
                {"name":"Ece","tone":"formal","interests":["kamera"],"notes":"Hızlı kargo istiyor",
                 "secondHandProfile":{"categories":["Electronics"],"brands":["apple","Sony"],"budget":null}}
                ```""");

        memoryService.updateMemoryFromInteractionInternal(9L, "Kamera bakıyorum", "Tamam");

        assertThat(memory.getUserName()).isEqualTo("Deniz");
        assertThat(memory.getPreferredTone()).isEqualTo("Formal");
        assertThat(memory.getUserNotes()).isEqualTo("Istanbul'da oturuyor\nHızlı kargo istiyor");
        assertThat(memory.getPermanentInterests()).containsExactly("kamera", "Electronics");
        assertThat(memory.getSecondHandProfileJson())
                .contains("\"brands\":[\"Apple\",\"Sony\"]").contains("\"categories\":[\"Electronics\"]");
    }

    private UserMemory memoryAfter(String userMessage) {
        UserMemory memory = new UserMemory(9L, "Friendly");
        when(userMemoryRepository.findById(9L)).thenReturn(Optional.of(memory));
        when(userMemoryRepository.save(any(UserMemory.class))).thenAnswer(inv -> inv.getArgument(0));
        when(geminiClient.generateJsonForMemory(any())).thenReturn("{}");
        memoryService.updateMemoryFromInteractionInternal(9L, userMessage, "ok");
        return memory;
    }

    @Test
    void ordinaryEnglishSentenceIsNotTakenAsTheUserName() {
        assertThat(memoryAfter("I am looking for a phone").getUserName()).isNull();
    }

    @Test
    void explicitNameIsStillRemembered() {
        assertThat(memoryAfter("My name is Deniz").getUserName()).isEqualTo("Deniz");
    }

    @Test
    void interestsAreSplitOnWholeWordsOnly() {
        assertThat(memoryAfter("I like lavender, seven wonders and vegan food").getPermanentInterests())
                .containsExactly("lavender", "seven wonders", "vegan food");
        assertThat(memoryAfter("Hobilerim: evcil hayvanlar ve seyahat").getPermanentInterests())
                .containsExactly("evcil hayvanlar", "seyahat");
    }
}
