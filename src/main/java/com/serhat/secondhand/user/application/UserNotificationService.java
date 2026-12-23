package com.serhat.secondhand.user.application;

import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.core.config.VerificationConfig;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.notification.application.NotificationEventPublisher;
import com.serhat.secondhand.notification.template.NotificationTemplateCatalog;
import com.serhat.secondhand.user.application.event.UserRegisteredEvent;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserNotificationService {

    private final EmailEventPublisher emailEventPublisher;
    private final VerificationConfig verificationConfig;
    private final NotificationEventPublisher notificationEventPublisher;
    private final NotificationTemplateCatalog notificationTemplateCatalog;

    /**
     * Sends only the welcome email. The account verification code is sent when the user asks for it
     * on the verification page ({@code VerificationService.sendAccountVerificationCode}).
     */
    @Async("notificationExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onUserRegistered(UserRegisteredEvent event) {
        sendWelcomeNotification(event.user());
    }

    public void sendWelcomeNotification(User user) {
        publish(EmailEvent.of(EmailTemplate.WELCOME, user));
    }

    public void sendVerificationCodeNotification(User user, String verificationCode) {
        publish(EmailEvent.of(EmailTemplate.VERIFICATION_CODE, user, codeData(verificationCode)));
    }

    @Async("notificationExecutor")
    public void sendPasswordResetCodeNotification(User user, String verificationCode) {
        publish(EmailEvent.of(EmailTemplate.PASSWORD_RESET, user, codeData(verificationCode)));
    }

    @Async("notificationExecutor")
    public void sendPhoneNumberUpdatedNotification(User user) {
        publish(EmailEvent.of(EmailTemplate.PHONE_UPDATED, user));
    }

    @Async("notificationExecutor")
    public void sendPriceChangeNotification(User user, String listingTitle, String oldPriceStr, String newPriceStr, UUID listingId) {
        publish(EmailEvent.of(EmailTemplate.PRICE_CHANGED, user, Map.of(
                "listingId", listingId,
                "listingTitle", listingTitle,
                "oldPrice", oldPriceStr,
                "newPrice", newPriceStr)));
        try {
            notificationEventPublisher.publishDispatch(
                    notificationTemplateCatalog.listingPriceDropped(
                            user.getId(), listingId, oldPriceStr, newPriceStr, listingTitle),
                    "user",
                    "price-dropped:" + user.getId() + ":" + listingId + ":" + newPriceStr);
        } catch (Exception e) {
            log.warn("Failed to publish price change notification for user {}: {}", user.getEmail(), e.getMessage());
        }
    }

    private Map<String, Object> codeData(String code) {
        return Map.of("code", code, "expiryMinutes", verificationConfig.getExpiryMinutes());
    }

    private void publish(EmailEvent event) {
        try {
            emailEventPublisher.publish(event);
        } catch (Exception e) {
            log.warn("Failed to publish {} email for user {}: {}",
                    event.template(), event.recipient().getEmail(), e.getMessage());
        }
    }
}
