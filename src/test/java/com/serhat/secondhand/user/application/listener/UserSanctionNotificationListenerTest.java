package com.serhat.secondhand.user.application.listener;

import com.serhat.secondhand.email.application.event.model.UserSanctionEmailData;
import com.serhat.secondhand.email.application.event.EmailEvent;
import com.serhat.secondhand.email.application.EmailTemplate;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.email.application.event.EmailEventPublisher;
import com.serhat.secondhand.notification.application.INotificationService;
import com.serhat.secondhand.notification.template.NotificationTemplateCatalog;
import com.serhat.secondhand.user.application.event.UserSanctionChangedEvent;
import com.serhat.secondhand.user.application.event.UserSanctionChangedEvent.Change;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import com.serhat.secondhand.user.domain.entity.enums.SanctionSource;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class UserSanctionNotificationListenerTest {

    private final UserSanctionRepository repo = mock(UserSanctionRepository.class);
    private final EmailEventPublisher emails = mock(EmailEventPublisher.class);
    private final INotificationService notifications = mock(INotificationService.class);
    private final NotificationTemplateCatalog templates = mock(NotificationTemplateCatalog.class);
    private final UserSanctionNotificationListener listener =
            new UserSanctionNotificationListener(repo, emails, notifications, templates);

    private UserSanction sanction(boolean accountBlock) {
        UserSanction s = UserSanction.builder().id(UUID.randomUUID()).sanctionNo("SNC-2026-0007")
                .user(User.builder().id(4L).name("Ayse").build())
                .accountBlock(accountBlock).source(SanctionSource.ADMIN)
                .reasonCategory(SanctionReasonCategory.SPAM).userMessage("Toplu mesaj gönderdiniz.")
                .internalNote("gizli not").status(SanctionStatus.ACTIVE)
                .startsAt(LocalDateTime.of(2026, 11, 27, 10, 0)).endsAt(LocalDateTime.of(2026, 11, 30, 10, 0)).build();
        s.setBlockedActions(EnumSet.of(RestrictedAction.SEND_MESSAGE, RestrictedAction.CREATE_LISTING));
        when(repo.findById(s.getId())).thenReturn(Optional.of(s));
        when(notifications.createAndSend(any())).thenReturn(Result.success());
        return s;
    }

    @Test
    void appliedSanctionEmailsTheUserMessageButNeverTheInternalNote() {
        UserSanction s = sanction(false);

        listener.onSanctionChanged(new UserSanctionChangedEvent(s.getId(), 4L, Change.APPLIED, true));

        ArgumentCaptor<EmailEvent> captor = ArgumentCaptor.forClass(EmailEvent.class);
        verify(emails).publish(captor.capture());
        EmailEvent email = captor.getValue();
        UserSanctionEmailData data = (UserSanctionEmailData) email.data();
        assertThat(email.template()).isEqualTo(EmailTemplate.SANCTION_APPLIED);
        assertThat(data.getUserMessage()).isEqualTo("Toplu mesaj gönderdiniz.");
        assertThat(data.getBlockedActions()).containsExactlyInAnyOrder(RestrictedAction.SEND_MESSAGE, RestrictedAction.CREATE_LISTING);
        assertThat(data.getEndsAt()).isEqualTo("30.11.2026 10:00");
        assertThat(data.isAppealViaSupport()).isTrue();
        assertThat(data.toString()).doesNotContain("gizli not");
        verify(templates).accountSanction(4L, s.getId(), "SNC-2026-0007", "APPLIED", s.getEndsAt());
    }

    @Test
    void eachChangeHasItsOwnEmail() {
        UserSanction s = sanction(true);
        for (Change change : Change.values()) {
            listener.onSanctionChanged(new UserSanctionChangedEvent(s.getId(), 4L, change, true));
        }
        ArgumentCaptor<EmailEvent> captor = ArgumentCaptor.forClass(EmailEvent.class);
        verify(emails, times(4)).publish(captor.capture());
        assertThat(captor.getAllValues()).extracting(EmailEvent::template).containsExactly(
                EmailTemplate.ACCOUNT_BLOCKED, EmailTemplate.SANCTION_UPDATED, EmailTemplate.SANCTION_LIFTED,
                EmailTemplate.SANCTION_EXPIRED);
    }

    @Test
    void complaintAndAppealChangesSendNothingHere() {
        UserSanction s = sanction(false);

        listener.onSanctionChanged(new UserSanctionChangedEvent(s.getId(), 4L, Change.APPLIED, false));

        verifyNoInteractions(emails, notifications);
    }
}
