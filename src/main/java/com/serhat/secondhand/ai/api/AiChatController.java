package com.serhat.secondhand.ai.api;

import com.serhat.secondhand.ai.application.GeminiAiService;
import com.serhat.secondhand.ai.dto.AiResponse;
import com.serhat.secondhand.ai.dto.ChatRequest;
import com.serhat.secondhand.ai.dto.UserMemoryDto;
import com.serhat.secondhand.ai.dto.UserQuestionRequest;
import com.serhat.secondhand.ai.memory.service.MemoryService;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/ai")
@RequiredArgsConstructor
@Tag(name = "Ai Chat", description = "Ai Chat operations")
public class AiChatController {

    private final GeminiAiService geminiAiService;
    private final MemoryService memoryService;

    @PostMapping("/chats")
    public ResponseEntity<AiResponse> chat(@AuthenticationPrincipal AuthenticatedUser user, @Valid @RequestBody ChatRequest request) {
        Long userId = user.id();
        UserQuestionRequest question = new UserQuestionRequest(request.message(), request.context());
        return ResultResponses.ok(Result.success(geminiAiService.askQuestion(userId, question)));
    }

    @PostMapping("/chats/new")
    public ResponseEntity<Void> newChat(@AuthenticationPrincipal AuthenticatedUser user) {
        Long userId = user.id();
        memoryService.clearConversationHistory(userId);
        return ResultResponses.noContent(Result.success());
    }

    @DeleteMapping("/chats/history")
    public ResponseEntity<Void> deleteHistory(@AuthenticationPrincipal AuthenticatedUser user) {
        Long userId = user.id();
        memoryService.clearConversationHistory(userId);
        return ResultResponses.noContent(Result.success());
    }

    @DeleteMapping("/memories")
    public ResponseEntity<Void> deleteMemory(@AuthenticationPrincipal AuthenticatedUser user) {
        Long userId = user.id();
        memoryService.deleteMemory(userId);
        return ResultResponses.noContent(Result.success());
    }

    @GetMapping("/memories")
    public ResponseEntity<UserMemoryDto> getMemory(@AuthenticationPrincipal AuthenticatedUser user) {
        return ResultResponses.ok(Result.success(memoryService.getMemoryDto(user.id())));
    }

    @PutMapping("/memories")
    public ResponseEntity<Void> updateMemory(@AuthenticationPrincipal AuthenticatedUser user, @Valid @RequestBody UserMemoryDto dto) {
        memoryService.updateMemory(user.id(), dto);
        return ResultResponses.ok(Result.success());
    }
}
