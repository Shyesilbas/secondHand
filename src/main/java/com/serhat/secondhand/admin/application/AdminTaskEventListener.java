package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.complaint.application.event.AppealReviewedEvent;
import com.serhat.secondhand.complaint.application.event.AppealSubmittedEvent;
import com.serhat.secondhand.complaint.application.event.ComplaintReviewedEvent;
import com.serhat.secondhand.complaint.application.event.ComplaintSubmittedEvent;
import com.serhat.secondhand.admin.config.AdminAssignmentProperties;
import com.serhat.secondhand.complaint.config.ComplaintModerationProperties;
import com.serhat.secondhand.support.application.event.SupportRequestSubmittedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Synchronizes complaints, appeals and support requests with {@code admin_tasks}:
 * opens a task when one is filed (2-hour SLA for complaints and appeals, {@code app.admin.assignment.support-response-window}
 * for support requests), routes it to an available admin, and marks complaint/appeal tasks {@code EXPIRED_TO_AI}
 * when Aura AI resolves them after the admin window.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class AdminTaskEventListener {

    private final AdminTaskService adminTaskService;
    private final ComplaintModerationProperties moderationProperties;
    private final AdminAssignmentProperties assignmentProperties;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onComplaintSubmitted(ComplaintSubmittedEvent event) {
        try {
            adminTaskService.createComplaintTask(
                    event.complaintId(),
                    event.targetLabel(),
                    event.reason(),
                    event.eligibleForReviewAt());
        } catch (Exception e) {
            log.warn("Failed to create admin task for complaint {}: {}", event.complaintId(), e.getMessage());
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onComplaintReviewed(ComplaintReviewedEvent event) {
        try {
            // If an admin decided it, AdminModerationService already marked it CLOSED; otherwise Aura resolved it.
            adminTaskService.expireComplaintTaskToAi(event.complaintId());
        } catch (Exception e) {
            log.warn("Failed to close expired admin task for complaint {}: {}", event.complaintId(), e.getMessage());
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onAppealSubmitted(AppealSubmittedEvent event) {
        try {
            adminTaskService.createAppealTask(
                    event.complaintId(),
                    event.submittedAt().plus(moderationProperties.getReview().getAppealAdminReviewWindow()));
        } catch (Exception e) {
            log.warn("Failed to create admin task for appeal {}: {}", event.complaintId(), e.getMessage());
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onAppealReviewed(AppealReviewedEvent event) {
        try {
            // If an admin decided it, AdminModerationService already marked it CLOSED; otherwise Aura resolved it.
            adminTaskService.expireAppealTaskToAi(event.complaintId());
        } catch (Exception e) {
            log.warn("Failed to close expired admin task for appeal {}: {}", event.complaintId(), e.getMessage());
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onSupportRequestSubmitted(SupportRequestSubmittedEvent event) {
        try {
            adminTaskService.createSupportTask(
                    event.requestId(),
                    event.requestNo(),
                    event.subjectLabel(),
                    event.category().name(),
                    event.createdAt().plus(assignmentProperties.getSupportResponseWindow()));
        } catch (Exception e) {
            log.warn("Failed to create admin task for support request {}: {}", event.requestNo(), e.getMessage());
        }
    }
}
