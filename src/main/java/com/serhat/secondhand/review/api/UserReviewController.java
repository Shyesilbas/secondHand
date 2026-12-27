package com.serhat.secondhand.review.api;

import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.review.application.ReviewService;
import com.serhat.secondhand.review.dto.ReviewDto;
import com.serhat.secondhand.review.dto.UserReviewStatsDto;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Reviews a user received or wrote, under the user's own path. */
@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Review", description = "Review operations")
public class UserReviewController {

    private final ReviewService reviewService;

    @GetMapping("/me/reviews/received")
    public ResponseEntity<Page<ReviewDto>> getMyReceivedReviews(
            @PageableDefault(size = 10) Pageable pageable,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        log.info("Getting reviews received by current user: {}", currentUser.id());
        return ResultResponses.ok(reviewService.getReviewsForUser(currentUser.id(), pageable));
    }

    @GetMapping("/{user-id}/reviews/received")
    public ResponseEntity<Page<ReviewDto>> getReviewsReceivedByUser(
            @PathVariable("user-id") Long userId,
            @PageableDefault(size = 10) Pageable pageable) {
        return ResultResponses.ok(reviewService.getReviewsForUser(userId, pageable));
    }

    @GetMapping("/{user-id}/reviews/written")
    public ResponseEntity<Page<ReviewDto>> getReviewsWrittenByUser(
            @PathVariable("user-id") Long userId,
            @PageableDefault(size = 10) Pageable pageable) {
        return ResultResponses.ok(reviewService.getReviewsByUser(userId, pageable));
    }

    @GetMapping("/{user-id}/review-stats")
    public ResponseEntity<UserReviewStatsDto> getUserReviewStats(@PathVariable("user-id") Long userId) {
        return ResultResponses.ok(reviewService.getUserReviewStats(userId));
    }
}
