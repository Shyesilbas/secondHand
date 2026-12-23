package com.serhat.secondhand.payment.application;

import com.serhat.secondhand.core.config.AppConfigProperties;
import com.serhat.secondhand.email.application.EmailTexts;
import com.serhat.secondhand.email.application.event.model.PaymentReceiptEmailData;
import com.serhat.secondhand.email.application.event.model.PaymentVerificationEmailData;
import com.serhat.secondhand.core.config.VerificationConfig;
import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.notification.application.NotificationEventPublisher;
import com.serhat.secondhand.notification.template.NotificationTemplateCatalog;
import com.serhat.secondhand.payment.dto.PaymentDto;
import com.serhat.secondhand.payment.entity.PaymentDirection;
import com.serhat.secondhand.payment.entity.PaymentStatus;
import com.serhat.secondhand.payment.entity.PaymentTransactionType;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class PaymentNotificationServiceTest {

    private final EmailEventPublisher emailEventPublisher = mock(EmailEventPublisher.class);
    private final VerificationConfig verificationConfig = mock(VerificationConfig.class);
    private final PaymentNotificationService service = new PaymentNotificationService(
            verificationConfig, new AppConfigProperties(), emailEventPublisher, mock(EmailTexts.class),
            mock(NotificationEventPublisher.class), mock(NotificationTemplateCatalog.class));

    private static User user() {
        User user = mock(User.class);
        when(user.getName()).thenReturn("Luka");
        when(user.getEmail()).thenReturn("luka@example.com");
        return user;
    }

    private static PaymentDto payment(PaymentTransactionType type, UUID paymentId, String provider, String listingTitle) {
        return new PaymentDto(paymentId, null, null, new BigDecimal("1000000"), "TRY", provider, null, type,
                PaymentDirection.OUTGOING, null, listingTitle, null, LocalDateTime.of(2026, 11, 15, 14, 22),
                PaymentStatus.COMPLETED, true, null);
    }

    private Object publishedData() {
        ArgumentCaptor<EmailEvent> captor = ArgumentCaptor.forClass(EmailEvent.class);
        verify(emailEventPublisher).publish(captor.capture());
        return captor.getValue().data();
    }

    private PaymentReceiptEmailData publishedReceipt() {
        return (PaymentReceiptEmailData) publishedData();
    }

    @Test
    void receiptWithoutListingOrProviderPrintsNoPlaceholders() {
        service.sendPaymentSuccessNotification(user(), payment(PaymentTransactionType.EWALLET_DEPOSIT, null, null, null));

        PaymentReceiptEmailData data = publishedReceipt();
        assertThat(data.transactionType()).isEqualTo(PaymentTransactionType.EWALLET_DEPOSIT);
        assertThat(data.amount()).isEqualTo("1.000.000,00 TRY");
        assertThat(data.listingTitle()).isNull();
        assertThat(data.paymentMethod()).isNull();
        assertThat(data.reference()).isNull();
    }

    @Test
    void purchaseReceiptKeepsRealValues() {
        UUID paymentId = UUID.fromString("a1b2c3d4-0000-0000-0000-000000000000");
        service.sendPaymentSuccessNotification(user(),
                payment(PaymentTransactionType.ITEM_PURCHASE, paymentId, "EWALLET", "Bisiklet"));

        PaymentReceiptEmailData data = publishedReceipt();
        assertThat(data.listingTitle()).isEqualTo("Bisiklet");
        assertThat(data.paymentMethod()).isEqualTo("EWALLET");
        assertThat(data.reference()).isEqualTo("A1B2C3D4");
        assertThat(data.transactionDate()).isEqualTo("15.11.2026 14:22");
    }

    @Test
    void verificationMailCarriesTheCodeAndItsExpiryAsFields() {
        when(verificationConfig.getExpiryMinutes()).thenReturn(3);
        service.sendPaymentVerificationNotification(user(), "123456", null);

        assertThat(publishedData()).isEqualTo(new PaymentVerificationEmailData("123456", 3, null));
    }
}
