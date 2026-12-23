package com.serhat.secondhand.user.application.listener;

import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.email.application.EmailFormats;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.email.application.event.model.UserSanctionEmailData;
import com.serhat.secondhand.notification.application.INotificationService;
import com.serhat.secondhand.notification.template.NotificationTemplateCatalog;
import com.serhat.secondhand.user.application.event.UserSanctionChangedEvent;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionSource;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;

/**
 * Emails and notifies the user about a sanction change after it commits. Complaint decisions and
 * appeal outcomes publish with {@code notifyUser = false}: they already send their own emails.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class UserSanctionNotificationListener {

    private final UserSanctionRepository sanctionRepository;
    private final EmailEventPublisher emailEventPublisher;
    private final INotificationService notificationService;
    private final NotificationTemplateCatalog templates;

    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void onSanctionChanged(UserSanctionChangedEvent event) {
        if (!event.notifyUser()) {
            return;
        }
        UserSanction sanction = sanctionRepository.findById(event.sanctionId()).orElse(null);
        if (sanction == null) {
            log.warn("Sanction {} vanished before its {} email", event.sanctionId(), event.change());
            return;
        }
        User user = sanction.getUser();
        try {
            emailEventPublisher.publish(email(user, sanction, event.change()));
        } catch (Exception e) {
            log.error("Failed to send {} email for sanction {}", event.change(), sanction.getSanctionNo(), e);
        }
        try {
            var result = notificationService.createAndSend(templates.accountSanction(user.getId(), sanction.getId(),
                    sanction.getSanctionNo(), event.change().name(), sanction.getEndsAt()));
            if (result.isError()) {
                log.warn("Sanction notification for {} failed: {}", sanction.getSanctionNo(), result.getMessage());
            }
        } catch (Exception e) {
            log.error("Failed to notify user about sanction {}", sanction.getSanctionNo(), e);
        }
    }

    private static EmailEvent email(User user, UserSanction s, UserSanctionChangedEvent.Change change) {
        EmailTemplate template = switch (change) {
            case APPLIED -> s.isAccountBlock() ? EmailTemplate.ACCOUNT_BLOCKED : EmailTemplate.SANCTION_APPLIED;
            case UPDATED -> EmailTemplate.SANCTION_UPDATED;
            case LIFTED -> EmailTemplate.SANCTION_LIFTED;
            case EXPIRED -> EmailTemplate.SANCTION_EXPIRED;
        };
        return EmailEvent.of(template, user, UserSanctionEmailData.builder()
                .sanctionNo(s.getSanctionNo())
                .accountBlock(s.isAccountBlock())
                .blockedActions(List.copyOf(s.blockedActions()))
                .reason(s.getReasonCategory())
                .userMessage(s.getUserMessage())
                .startsAt(EmailFormats.dateTime(s.getStartsAt()))
                .endsAt(EmailFormats.dateTime(s.getEndsAt()))
                .liftMessage(s.getLiftUserMessage())
                .appealViaSupport(s.getSource() != SanctionSource.COMPLAINT)
                .build());
    }
}
