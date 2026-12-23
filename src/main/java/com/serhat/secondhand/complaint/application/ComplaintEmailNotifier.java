package com.serhat.secondhand.complaint.application;

import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.email.application.EmailFormats;
import com.serhat.secondhand.complaint.AppealStatus;
import com.serhat.secondhand.complaint.ComplaintStatus;
import com.serhat.secondhand.complaint.PenaltyAction;
import com.serhat.secondhand.complaint.ViolationCategory;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.email.application.event.model.ComplaintOutcomeEmailData;
import com.serhat.secondhand.email.application.event.model.ComplaintSubmittedEmailData;
import com.serhat.secondhand.email.application.event.model.ModerationAppealOutcomeEmailData;
import com.serhat.secondhand.email.application.event.model.ModerationSanctionEmailData;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * Builds and publishes the moderation emails listed in docs/aura-trust-safety-and-complaint-moderation.md (section 7).
 * Callers must invoke it after the owning transaction commits.
 */
@Component
@RequiredArgsConstructor
public class ComplaintEmailNotifier {

    private final EmailEventPublisher emailEventPublisher;

    public void sendSubmitted(User complainer, String complaintId, String targetLabel,
                              String reason, LocalDateTime eligibleForReviewAt) {
        ComplaintSubmittedEmailData data = ComplaintSubmittedEmailData.builder()
                .complaintId(complaintId)
                .targetLabel(targetLabel)
                .reason(reason)
                .eligibleAt(EmailFormats.dateTime(eligibleForReviewAt))
                .build();
        emailEventPublisher.publish(EmailEvent.of(EmailTemplate.COMPLAINT_SUBMITTED, complainer, data));
    }

    /** Only closed outcomes ({@code RESOLVED}, {@code DISMISSED}) produce an email. */
    public void sendOutcome(User complainer, String complaintId, ComplaintStatus status, String targetLabel,
                            String adminNotes, LocalDateTime resolvedAt) {
        ComplaintOutcomeEmailData data = ComplaintOutcomeEmailData.builder()
                .complaintId(complaintId)
                .targetLabel(targetLabel)
                .adminNotes(adminNotes)
                .resolvedAt(EmailFormats.dateTime(resolvedAt))
                .build();
        EmailTemplate template = switch (status) {
            case RESOLVED -> EmailTemplate.COMPLAINT_RESOLVED;
            case DISMISSED -> EmailTemplate.COMPLAINT_DISMISSED;
            case PENDING, INVESTIGATING ->
                    throw new IllegalArgumentException("No outcome email for open complaint status " + status);
        };
        emailEventPublisher.publish(EmailEvent.of(template, complainer, data));
    }

    /** {@link PenaltyAction#NONE} sends nothing; every other ladder step has its own email. */
    public void sendSanction(User penalizedUser, PenaltyAction action, SanctionDetails details) {
        if (action == PenaltyAction.NONE) {
            return;
        }
        ModerationSanctionEmailData data = ModerationSanctionEmailData.builder()
                .complaintId(details.complaintId())
                .violation(details.violationCategory() == null ? null : details.violationCategory().name())
                .adminNotes(details.adminNotes())
                .listingTitle(details.listingTitle())
                .bannedUntil(EmailFormats.dateTime(details.bannedUntil()))
                .warningCount(details.warningCount())
                .warningThreshold(details.warningThreshold())
                .appealDeadline(EmailFormats.dateTime(details.appealDeadline()))
                .build();
        EmailTemplate template = switch (action) {
            case WARNING -> EmailTemplate.MODERATION_WARNING;
            case LISTING_SUSPENDED -> EmailTemplate.LISTING_SUSPENDED;
            case TEMP_BAN_7_DAYS -> EmailTemplate.TEMP_BAN;
            case PERM_BAN -> EmailTemplate.PERM_BAN;
            case NONE -> throw new IllegalStateException("unreachable");
        };
        emailEventPublisher.publish(EmailEvent.of(template, penalizedUser, data));
    }

    /** Only decided appeals ({@code APPROVED}, {@code REJECTED}) produce an email. */
    public void sendAppealOutcome(User appellant, String complaintId, AppealStatus appealStatus,
                                  boolean penaltyReversed, String explanation) {
        boolean approved = switch (appealStatus) {
            case APPROVED -> true;
            case REJECTED -> false;
            case NONE, PENDING ->
                    throw new IllegalArgumentException("No appeal email for undecided appeal status " + appealStatus);
        };
        ModerationAppealOutcomeEmailData data = ModerationAppealOutcomeEmailData.builder()
                .complaintId(complaintId)
                .approved(approved)
                .penaltyReversed(approved && penaltyReversed)
                .explanation(explanation)
                .build();
        emailEventPublisher.publish(EmailEvent.of(EmailTemplate.APPEAL_OUTCOME, appellant, data));
    }

    public record SanctionDetails(
            String complaintId,
            ViolationCategory violationCategory,
            String adminNotes,
            String listingTitle,
            LocalDateTime bannedUntil,
            Integer warningCount,
            Integer warningThreshold,
            LocalDateTime appealDeadline
    ) {
    }
}
