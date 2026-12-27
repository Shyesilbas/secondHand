package com.serhat.secondhand.email.api;

import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.email.application.EmailService;
import com.serhat.secondhand.email.domain.entity.enums.EmailType;
import com.serhat.secondhand.email.dto.EmailDto;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/emails")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Email Management", description = "Email operations and history")
public class EmailController {

    private final EmailService emailService;


    @GetMapping("/my-emails")
    public ResponseEntity<Page<EmailDto>> getMyEmails(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @RequestParam(value = "types", required = false) List<EmailType> types,
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {

        log.info("Getting email history for userId: {} with types: {}", currentUser.id(), types);
        Page<EmailDto> emails = emailService.getUserEmails(currentUser.id(), types, pageable);
        return ResponseEntity.ok(emails);
    }

    @PatchMapping("/read-all")
    public ResponseEntity<Map<String, Object>> markAllAsRead(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.info("Marking all emails as read for userId: {}", currentUser.id());
        int count = emailService.markAllAsRead(currentUser.id());
        return ResponseEntity.ok(Map.of("markedCount", count));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<EmailDto> markEmailAsRead(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.info("Marking email {} as read for userId: {}", id, currentUser.id());
        EmailDto updatedEmail = emailService.markAsRead(id, currentUser.id(), currentUser.email());
        return ResponseEntity.ok(updatedEmail);
    }

    @GetMapping("/unread-count")
    public ResponseEntity<Map<String, Long>> getUnreadCount(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        long count = emailService.getUnreadCount(currentUser.id());
        return ResponseEntity.ok(Map.of("unreadCount", count));
    }

    @DeleteMapping("/{email-id}")
    public ResponseEntity<String> delete(
            @PathVariable("email-id") UUID emailId,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResultResponses.ok(emailService.deleteEmail(emailId, currentUser.id()));
    }

    @DeleteMapping
    public ResponseEntity<String> deleteAll(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(emailService.deleteAllEmails(currentUser.id()));
    }
}
