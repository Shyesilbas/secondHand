package com.serhat.secondhand.admin.dto;

import com.serhat.secondhand.complaint.AppealStatus;
import com.serhat.secondhand.complaint.ComplaintStatus;
import com.serhat.secondhand.complaint.PenaltyAction;
import com.serhat.secondhand.complaint.ViolationCategory;

import java.time.LocalDateTime;

public record AdminComplaintHistoryItemDto(
        String complaintId,
        String reason,
        ComplaintStatus status,
        ViolationCategory violationCategory,
        PenaltyAction penaltyAction,
        AppealStatus appealStatus,
        LocalDateTime createdAt,
        LocalDateTime resolvedAt
) {
}
