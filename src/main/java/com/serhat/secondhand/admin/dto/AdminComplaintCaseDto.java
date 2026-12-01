package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.complaint.ComplaintStatus;
import com.serhat.secondhand.complaint.PenaltyAction;
import com.serhat.secondhand.complaint.ViolationCategory;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Full case file of one complaint: both parties with their standing, the listing or chat message it is about,
 * evidence, the AI verdict, the appeal, the linked tasks, the sanction ladder and every admin action on it.
 * {@code ladder.recommendedAction} is what applying the next step would do while the complaint is open;
 * {@code sanctions} are the sanction records created from or linked to this complaint.
 */
public record AdminComplaintCaseDto(
        String id,
        ComplaintStatus status,
        String reason,
        String description,
        LocalDateTime createdAt,
        LocalDateTime eligibleForReviewAt,
        LocalDateTime resolvedAt,
        String adminNotes,
        AdminUserRefDto complainer,
        AdminUserRefDto complainedUser,
        AdminListingRefDto listing,
        Long chatRoomId,
        AdminReportedMessageDto reportedMessage,
        List<String> evidenceImageUrls,
        ViolationCategory violationCategory,
        PenaltyAction penaltyAction,
        BigDecimal aiConfidenceScore,
        LocalDateTime aiReviewedAt,
        boolean badFaithReport,
        PenaltyAction complainerPenaltyAction,
        AdminAppealSummaryDto appeal,
        AdminTaskRefDto complaintTask,
        AdminTaskRefDto appealTask,
        AdminSanctionLadderDto ladder,
        List<AdminSanctionDto> sanctions,
        List<AdminAuditEntryDto> adminActions
) {
}
