package com.serhat.secondhand.user.application.listener;

import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.email.application.event.impl.UserSanctionEmailEvent;
import com.serhat.secondhand.email.application.event.model.UserSanctionEmailData;
import com.serhat.secondhand.email.config.EmailConfig;
import com.serhat.secondhand.notification.application.INotificationService;
import com.serhat.secondhand.notification.template.NotificationTemplateCatalog;
import com.serhat.secondhand.user.application.event.UserSanctionChangedEvent;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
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

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Emails and notifies the user about a sanction change after it commits. Complaint decisions and
 * appeal outcomes publish with {@code notifyUser = false}: they already send their own emails.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class UserSanctionNotificationListener {

    static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("dd.MM.yyyy HH:mm");

    static final Map<RestrictedAction, String> ACTION_LABELS = new EnumMap<>(Map.of(
            RestrictedAction.SEND_MESSAGE, "Mesaj gönderme",
            RestrictedAction.CREATE_LISTING, "İlan verme",
            RestrictedAction.MAKE_OFFER, "Teklif verme",
            RestrictedAction.CHECKOUT, "Satın alma"
    ));

    static final Map<SanctionReasonCategory, String> REASON_LABELS = new EnumMap<>(Map.of(
            SanctionReasonCategory.HARASSMENT, "Taciz veya hakaret",
            SanctionReasonCategory.FRAUD_RISK, "Dolandırıcılık şüphesi",
            SanctionReasonCategory.OFF_PLATFORM_TRADING, "Platform dışı işlem",
            SanctionReasonCategory.PROHIBITED_LISTING, "Kurallara aykırı ilan",
            SanctionReasonCategory.PAYMENT_ABUSE, "Ödeme kötüye kullanımı",
            SanctionReasonCategory.SPAM, "Spam veya toplu mesaj",
            SanctionReasonCategory.COMPLAINT_DECISION, "Şikayet kararı",
            SanctionReasonCategory.POLICY_VIOLATION, "Kullanım koşulları ihlali",
            SanctionReasonCategory.OTHER, "Diğer"
    ));

    private final UserSanctionRepository sanctionRepository;
    private final EmailEventPublisher emailEventPublisher;
    private final EmailConfig emailConfig;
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

    UserSanctionEmailEvent email(User user, UserSanction s, UserSanctionChangedEvent.Change change) {
        UserSanctionEmailData data = data(user, s);
        EmailConfig.Moderation subjects = emailConfig.getModeration();
        return switch (change) {
            case APPLIED -> UserSanctionEmailEvent.applied(user,
                    s.isAccountBlock() ? subjects.getAccountBlockedSubject() : subjects.getSanctionAppliedSubject(), data);
            case UPDATED -> UserSanctionEmailEvent.updated(user, subjects.getSanctionUpdatedSubject(), data);
            case LIFTED -> UserSanctionEmailEvent.lifted(user, subjects.getSanctionLiftedSubject(), data);
            case EXPIRED -> UserSanctionEmailEvent.expired(user, subjects.getSanctionExpiredSubject(), data);
        };
    }

    static UserSanctionEmailData data(User user, UserSanction s) {
        List<String> actions = s.blockedActions().stream().map(ACTION_LABELS::get).toList();
        return UserSanctionEmailData.builder()
                .userName(user.getName())
                .sanctionNo(s.getSanctionNo())
                .accountBlock(s.isAccountBlock())
                .blockedActions(actions)
                .reasonLabel(REASON_LABELS.get(s.getReasonCategory()))
                .userMessage(s.getUserMessage())
                .startsAt(format(s.getStartsAt()))
                .endsAt(format(s.getEndsAt()))
                .liftMessage(s.getLiftUserMessage())
                .appealViaSupport(s.getSource() != SanctionSource.COMPLAINT)
                .complaintId(s.getComplaintId())
                .build();
    }

    private static String format(LocalDateTime value) {
        return value == null ? null : value.format(DATE_TIME);
    }
}
