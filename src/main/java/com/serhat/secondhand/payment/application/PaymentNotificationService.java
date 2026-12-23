package com.serhat.secondhand.payment.application;

import com.serhat.secondhand.user.domain.entity.enums.MembershipPlan;
import com.serhat.secondhand.payment.entity.PaymentTransactionType;
import com.serhat.secondhand.email.application.event.model.PaymentVerificationEmailData;
import com.serhat.secondhand.email.application.event.model.PaymentSummaryEmailData;
import com.serhat.secondhand.email.application.event.model.PaymentReceiptEmailData;
import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.EmailTexts;
import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.email.application.EmailFormats;
import com.serhat.secondhand.core.config.AppConfigProperties;
import com.serhat.secondhand.core.config.VerificationConfig;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.email.application.event.model.MembershipUpgradeEmailData;
import com.serhat.secondhand.notification.application.NotificationEventPublisher;
import com.serhat.secondhand.notification.template.NotificationTemplateCatalog;
import com.serhat.secondhand.payment.dto.PaymentDto;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentNotificationService {

    private final VerificationConfig verificationConfig;
    private final AppConfigProperties appConfigProperties;
    private final EmailEventPublisher emailEventPublisher;
    private final EmailTexts emailTexts;
    private final NotificationEventPublisher notificationEventPublisher;
    private final NotificationTemplateCatalog notificationTemplateCatalog;

    @Async("notificationExecutor")
    public void sendPaymentSuccessNotification(User user, PaymentDto payment) {
        try {
            if (payment.transactionType() == PaymentTransactionType.MEMBERSHIP_PAYMENT) {
                sendMembershipEmail(user, payment);
                notificationEventPublisher.publishDispatch(
                        notificationTemplateCatalog.membershipActivated(user.getId(), plain(payment.amount()),
                                currency(payment), typeLabel(payment)),
                        "payment", "membership-success:" + user.getId() + ":" + payment.paymentId());
                return;
            }
            sendReceipt(user, payment);
            notificationEventPublisher.publishDispatch(
                    notificationTemplateCatalog.paymentSucceeded(
                            user.getId(), plain(payment.amount()), payment.currency(), payment.listingTitle(),
                            typeLabel(payment), payment.transactionType().name(), payment.listingId()),
                    "payment", "payment-success:" + user.getId() + ":" + payment.paymentId());
        } catch (RuntimeException e) {
            log.warn("Failed to publish payment success notification for user {}: {}", user.getEmail(), e.getMessage());
        }
    }

    private void sendReceipt(User user, PaymentDto payment) {
        emailEventPublisher.publish(EmailEvent.of(EmailTemplate.PAYMENT_RECEIPT, user, PaymentReceiptEmailData.builder()
                .transactionType(payment.transactionType())
                .amount(EmailFormats.money(payment.amount(), payment.currency()))
                .listingTitle(payment.listingTitle())
                .paymentMethod(payment.providerName())
                .transactionDate(EmailFormats.dateTime(
                        payment.processedAt() != null ? payment.processedAt() : LocalDateTime.now()))
                .reference(shortReference(payment.paymentId()))
                .build()));
    }

    private void sendMembershipEmail(User user, PaymentDto payment) {
        LocalDateTime start = LocalDateTime.now();
        emailEventPublisher.publish(EmailEvent.of(EmailTemplate.MEMBERSHIP_ACTIVATED, user, MembershipUpgradeEmailData.builder()
                .amount(EmailFormats.money(payment.amount(), payment.currency()))
                .paymentId(shortReference(payment.paymentId()))
                .benefits(MembershipPlan.PREMIUM.getBenefits())
                .date(EmailFormats.dateTime(start))
                .expiryDate(EmailFormats.dateTime(start.plusDays(appConfigProperties.getMembership().getPremiumDurationDays())))
                .build()));
    }

    /** @param summary what the code pays for; null when only the code is sent */
    public void sendPaymentVerificationNotification(User user, String code, PaymentSummaryEmailData summary) {
        try {
            emailEventPublisher.publish(EmailEvent.of(EmailTemplate.PAYMENT_VERIFICATION, user,
                    new PaymentVerificationEmailData(code, verificationConfig.getExpiryMinutes(), summary)));
        } catch (RuntimeException e) {
            log.error("Failed to publish payment verification notification for user {}: {}",
                    user.getEmail(), e.getMessage(), e);
            throw new BusinessException("Failed to send payment verification email: " + e.getMessage(),
                    HttpStatus.INTERNAL_SERVER_ERROR, "PAYMENT_VERIFICATION_EMAIL_FAILED");
        }
    }

    private String typeLabel(PaymentDto payment) {
        return emailTexts.label("transaction", payment.transactionType());
    }

    private static String currency(PaymentDto payment) {
        return payment.currency() != null ? payment.currency() : "TRY";
    }

    private static String plain(BigDecimal amount) {
        return amount != null ? amount.toPlainString() : "";
    }

    private static String shortReference(UUID paymentId) {
        return paymentId != null ? paymentId.toString().substring(0, 8).toUpperCase(Locale.ROOT) : null;
    }
}
