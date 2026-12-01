package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.complaint.AppealStatus;
import com.serhat.secondhand.complaint.ComplaintStatus;
import com.serhat.secondhand.complaint.PenaltyAction;
import com.serhat.secondhand.complaint.ViolationCategory;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

public record AdminComplaintSummaryDto(
        String id,
        Long complainerId,
        String complainerEmail,
        Long complainedUserId,
        String complainedUserEmail,
        boolean listingComplaint,
        UUID listingId,
        String listingNo,
        String listingTitle,
        boolean hasReportedMessage,
        String reason,
        String description,
        ComplaintStatus status,
        ViolationCategory violationCategory,
        PenaltyAction penaltyAction,
        BigDecimal aiConfidenceScore,
        AppealStatus appealStatus,
        String adminNotes,
        LocalDateTime createdAt,
        LocalDateTime aiReviewedAt,
        AdminTaskRefDto task
) {
}
