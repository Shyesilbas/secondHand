package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.complaint.AppealStatus;
import com.serhat.secondhand.complaint.PenaltyAction;
import com.serhat.secondhand.complaint.ViolationCategory;

import java.time.LocalDateTime;
import java.util.UUID;

/** An appeal with the decision it contests, so it can be judged without opening the complaint first. */
public record AdminAppealSummaryDto(
        String complaintId,
        Long appellantId,
        String appellantEmail,
        Long complainerId,
        String complainerEmail,
        String complaintReason,
        String complaintDescription,
        UUID listingId,
        String listingNo,
        String listingTitle,
        ViolationCategory violationCategory,
        PenaltyAction originalPenalty,
        String originalDecisionNotes,
        LocalDateTime originalDecidedAt,
        AppealStatus appealStatus,
        String appealReason,
        String appealDecisionNotes,
        LocalDateTime appealSubmittedAt,
        LocalDateTime aiFallbackAt,
        LocalDateTime appealReviewedAt,
        AdminTaskRefDto task
) {
}
