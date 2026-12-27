package com.serhat.secondhand.review.api;

import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.result.ResultResponses;
import com.serhat.secondhand.review.dto.CreateReviewRequest;
import com.serhat.secondhand.review.dto.ReviewDto;
import com.serhat.secondhand.review.application.ReviewService;
import com.serhat.secondhand.review.util.ReviewErrorCodes;
import com.serhat.secondhand.core.security.AuthenticatedUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import io.swagger.v3.oas.annotations.tags.Tag;

import java.util.Arrays;
import java.util.List;

@RestController
@RequestMapping("/api/v1/reviews")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Review", description = "Review operations")
public class ReviewController {
    private static final int MAX_ORDER_ITEM_IDS = 100;

    private final ReviewService reviewService;

    @PostMapping
    public ResponseEntity<ReviewDto> createReview(
            @Valid @RequestBody CreateReviewRequest request,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {

        log.info("API request to create review by user: {}", currentUser.id());
        return ResultResponses.ok(reviewService.createReview(currentUser.id(), request));
    }

    @GetMapping
    public ResponseEntity<List<ReviewDto>> getReviewsByOrderItems(
            @RequestParam("orderItemIds") String orderItemIdsParam,
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        if (orderItemIdsParam == null || orderItemIdsParam.isBlank()) {
            throw new BusinessException(ReviewErrorCodes.INVALID_ORDER_ITEM_IDS);
        }

        List<Long> ids;
        try {
            ids = Arrays.stream(orderItemIdsParam.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .map(Long::parseLong)
                    .toList();
        } catch (NumberFormatException e) {
            throw new BusinessException(ReviewErrorCodes.INVALID_ORDER_ITEM_IDS);
        }

        if (ids.isEmpty()) {
            throw new BusinessException(ReviewErrorCodes.INVALID_ORDER_ITEM_IDS);
        }
        if (ids.size() > MAX_ORDER_ITEM_IDS) {
            throw new BusinessException(ReviewErrorCodes.TOO_MANY_ORDER_ITEM_IDS);
        }

        return ResultResponses.ok(reviewService.getReviewsByOrderItems(ids, currentUser.id()));
    }
}
