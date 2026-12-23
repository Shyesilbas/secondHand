package com.serhat.secondhand.user.application;

import static org.assertj.core.api.Assertions.assertThat;
import java.util.Map;
import org.mockito.ArgumentCaptor;
import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.core.config.VerificationConfig;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.notification.application.NotificationEventPublisher;
import com.serhat.secondhand.notification.template.NotificationTemplateCatalog;
import com.serhat.secondhand.user.application.event.UserRegisteredEvent;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.Test;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class UserNotificationServiceRegistrationTest {

    private final EmailEventPublisher emailEventPublisher = mock(EmailEventPublisher.class);
    private final UserNotificationService service = new UserNotificationService(
            emailEventPublisher, new VerificationConfig(), mock(NotificationEventPublisher.class),
            mock(NotificationTemplateCatalog.class));

    @Test
    void registrationSendsTheWelcomeEmailButNoVerificationCode() {
        User user = User.builder().id(7L).name("Test").email("new@test.local").build();

        service.onUserRegistered(new UserRegisteredEvent(user));

        ArgumentCaptor<EmailEvent> captor = ArgumentCaptor.forClass(EmailEvent.class);
        verify(emailEventPublisher).publish(captor.capture());
        assertThat(captor.getValue().template()).isEqualTo(EmailTemplate.WELCOME);
    }

    @Test
    void codeEmailsStateTheConfiguredExpiry() {
        User user = User.builder().id(7L).name("Test").email("new@test.local").build();

        service.sendPasswordResetCodeNotification(user, "654321");

        verify(emailEventPublisher).publish(EmailEvent.of(EmailTemplate.PASSWORD_RESET, user,
                Map.of("code", "654321", "expiryMinutes", new VerificationConfig().getExpiryMinutes())));
    }
}
