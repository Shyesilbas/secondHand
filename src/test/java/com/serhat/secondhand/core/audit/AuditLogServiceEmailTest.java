package com.serhat.secondhand.core.audit;

import static org.mockito.Mockito.times;
import static org.assertj.core.api.Assertions.assertThat;
import java.time.LocalDateTime;
import org.mockito.ArgumentCaptor;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.ParameterizedTest;
import com.serhat.secondhand.email.application.event.model.SecurityAlertEmailData;
import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.core.audit.entity.AuditLog;
import com.serhat.secondhand.core.audit.mapper.AuditLogMapper;
import com.serhat.secondhand.core.audit.repository.AuditLogRepository;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.security.ClientIpResolver;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.lenient;

/** Successful logins and logouts are visible on the security page only; no mail is sent for them. */
@ExtendWith(MockitoExtension.class)
class AuditLogServiceEmailTest {

    @Mock private AuditLogRepository auditLogRepository;
    @Mock private AuditLogMapper auditLogMapper;
    @Mock private UserRepository userRepository;
    @Mock private EmailEventPublisher emailEventPublisher;
    @Mock private ClientIpResolver clientIpResolver;

    private AuditLogService service;

    @BeforeEach
    void setUp() {
        service = new AuditLogService(auditLogRepository, auditLogMapper, userRepository, emailEventPublisher, clientIpResolver);
        lenient().when(userRepository.findByEmail("a@b.c")).thenReturn(Optional.of(User.builder().email("a@b.c").name("Ada").build()));
    }

    @Test
    void successfulLogin_isAuditedWithoutMail() {
        service.logLogin("a@b.c", "1.2.3.4", "ua", true, null);

        verify(auditLogRepository).save(any(AuditLog.class));
        verify(emailEventPublisher, never()).publish(any());
    }

    @Test
    void googleLogin_isAuditedWithoutMail() {
        service.logLoginViaGoogle("a@b.c", 1L, "1.2.3.4", "ua");

        verify(auditLogRepository).save(any(AuditLog.class));
        verify(emailEventPublisher, never()).publish(any());
    }

    @Test
    void logout_isAuditedWithoutMail() {
        service.logLogout("a@b.c", 1L, "1.2.3.4", "ua");

        verify(auditLogRepository).save(any(AuditLog.class));
        verify(emailEventPublisher, never()).publish(any());
    }

    @Test
    void failedLogin_stillAlertsTheOwner() {
        service.logLogin("a@b.c", "1.2.3.4", "ua", false, "bad credentials");

        ArgumentCaptor<EmailEvent> captor = ArgumentCaptor.forClass(EmailEvent.class);
        verify(emailEventPublisher).publish(captor.capture());
        assertThat(captor.getValue().template()).isEqualTo(EmailTemplate.LOGIN_FAILED);
    }

    @Test
    void passwordChange_tellsSuccessFromFailure() {
        service.logPasswordChange("a@b.c", 1L, "1.2.3.4", "ua", true, null);
        service.logPasswordChange("a@b.c", 1L, "1.2.3.4", "ua", false, "wrong password");

        ArgumentCaptor<EmailEvent> captor = ArgumentCaptor.forClass(EmailEvent.class);
        verify(emailEventPublisher, times(2)).publish(captor.capture());
        assertThat(captor.getAllValues()).extracting(EmailEvent::template)
                .containsExactly(EmailTemplate.PASSWORD_CHANGED, EmailTemplate.PASSWORD_CHANGE_FAILED);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/143.0 Safari/537.36 | Google Chrome | macOS",
            "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1 | Safari | iOS",
            "Mozilla/5.0 (Linux; Android 15) Chrome/143.0 Mobile Safari/537.36 | Google Chrome | Android",
            "Mozilla/5.0 (Windows NT 10.0) Chrome/143.0 Safari/537.36 Edg/143.0 | Microsoft Edge | Windows"
    })
    void deviceIsReadFromTheUserAgent(String userAgent, String browser, String operatingSystem) {
        SecurityAlertEmailData data = SecurityAlertEmailData.of("1.2.3.4", userAgent, LocalDateTime.now(), true);
        assertThat(data.browser()).isEqualTo(browser);
        assertThat(data.operatingSystem()).isEqualTo(operatingSystem);
    }
}
