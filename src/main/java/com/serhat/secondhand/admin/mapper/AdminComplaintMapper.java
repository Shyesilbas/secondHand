package com.serhat.secondhand.admin.mapper;

import com.serhat.secondhand.admin.dto.AdminAppealSummaryDto;
import com.serhat.secondhand.admin.dto.AdminComplaintSummaryDto;
import com.serhat.secondhand.admin.dto.AdminTaskRefDto;
import com.serhat.secondhand.complaint.Complaint;

import java.time.Duration;
import java.time.LocalDateTime;

/** Complaint and appeal rows of the admin panel. */
public final class AdminComplaintMapper {

    private AdminComplaintMapper() {
    }

    public static AdminComplaintSummaryDto toSummary(Complaint c, AdminTaskRefDto task) {
        return new AdminComplaintSummaryDto(
                c.getId(),
                c.getComplainer() != null ? c.getComplainer().getId() : null,
                c.getComplainer() != null ? c.getComplainer().getEmail() : null,
                c.getComplainedUser() != null ? c.getComplainedUser().getId() : null,
                c.getComplainedUser() != null ? c.getComplainedUser().getEmail() : null,
                c.getListing() != null,
                c.getListing() != null ? c.getListing().getId() : null,
                c.getListing() != null ? c.getListing().getListingNo() : null,
                c.getListing() != null ? c.getListing().getTitle() : null,
                c.getReportedMessageId() != null,
                c.getReason(),
                c.getDescription(),
                c.getStatus(),
                c.getViolationCategory(),
                c.getPenaltyAction(),
                c.getAiConfidenceScore(),
                c.getAppealStatus(),
                c.getAdminNotes(),
                c.getCreatedAt(),
                c.getAiReviewedAt(),
                task
        );
    }

    /** {@code adminWindow} is how long an admin has before Aura may decide the appeal. */
    public static AdminAppealSummaryDto toAppeal(Complaint c, Duration adminWindow, AdminTaskRefDto task) {
        LocalDateTime aiFallbackAt = c.getAppealSubmittedAt() != null ? c.getAppealSubmittedAt().plus(adminWindow) : null;
        return new AdminAppealSummaryDto(
                c.getId(),
                c.getComplainedUser() != null ? c.getComplainedUser().getId() : null,
                c.getComplainedUser() != null ? c.getComplainedUser().getEmail() : null,
                c.getComplainer() != null ? c.getComplainer().getId() : null,
                c.getComplainer() != null ? c.getComplainer().getEmail() : null,
                c.getReason(),
                c.getDescription(),
                c.getListing() != null ? c.getListing().getId() : null,
                c.getListing() != null ? c.getListing().getListingNo() : null,
                c.getListing() != null ? c.getListing().getTitle() : null,
                c.getViolationCategory(),
                c.getPenaltyAction(),
                c.getAdminNotes(),
                c.getResolvedAt(),
                c.getAppealStatus(),
                c.getAppealReason(),
                c.getAppealDecisionNotes(),
                c.getAppealSubmittedAt(),
                aiFallbackAt,
                c.getAppealReviewedAt(),
                task
        );
    }
}
