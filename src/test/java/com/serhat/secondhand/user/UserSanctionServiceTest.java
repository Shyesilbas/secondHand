package com.serhat.secondhand.user;

import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.user.application.UserRestrictionService;
import com.serhat.secondhand.user.application.UserSanctionService;
import com.serhat.secondhand.user.application.UserSanctionService.SanctionCommand;
import com.serhat.secondhand.user.application.event.UserSanctionChangedEvent;
import com.serhat.secondhand.user.application.event.UserSanctionChangedEvent.Change;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import com.serhat.secondhand.user.domain.entity.enums.SanctionSource;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import com.serhat.secondhand.user.util.UserErrorCodes;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.*;

class UserSanctionServiceTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 11, 27, 10, 0);

    private final List<UserSanction> store = new ArrayList<>();
    private final UserRestrictionService restrictions = mock(UserRestrictionService.class);
    private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
    private final UserSanctionService service =
            new UserSanctionService(InMemorySanctionRepository.create(store), restrictions, events);
    private final User user = User.builder().id(5L).email("u@secondhand.local").accountStatus(AccountStatus.ACTIVE).build();

    private SanctionCommand command(Set<RestrictedAction> actions, boolean accountBlock, LocalDateTime end, String message) {
        return new SanctionCommand(user, actions, accountBlock, end, SanctionSource.ADMIN, SanctionReasonCategory.SPAM,
                message, "internal", null, null, null, 1L, "Ops (ADM-1)", true);
    }

    @Test
    void chatRestrictionOnlyFlagsChatAndKeepsTheAccountActive() {
        UserSanction s = service.apply(command(EnumSet.of(RestrictedAction.SEND_MESSAGE), false, NOW.plusDays(3),
                "Toplu mesaj gönderdiniz."), NOW);

        assertThat(s.getSanctionNo()).startsWith("SNC-");
        assertThat(s.blockedActions()).containsExactly(RestrictedAction.SEND_MESSAGE);
        assertThat(user.isChatRestricted()).isTrue();
        assertThat(user.isListingRestricted()).isFalse();
        assertThat(user.getBannedUntil()).isEqualTo(NOW.plusDays(3));
        assertThat(user.getRestrictionReason()).isEqualTo("Toplu mesaj gönderdiniz.");
        assertThat(user.getAccountStatus()).isEqualTo(AccountStatus.ACTIVE);
        verify(events).publishEvent(new UserSanctionChangedEvent(s.getId(), 5L, Change.APPLIED, true));
        verify(restrictions).invalidate(5L);
    }

    @Test
    void liftingOneSanctionLeavesTheOverlappingOneInForce() {
        UserSanction shortChat = service.apply(command(EnumSet.of(RestrictedAction.SEND_MESSAGE), false,
                NOW.plusDays(3), "kisa"), NOW);
        service.apply(command(EnumSet.of(RestrictedAction.SEND_MESSAGE, RestrictedAction.CREATE_LISTING), false,
                NOW.plusDays(10), "uzun"), NOW.plusMinutes(1));

        service.lift(shortChat, 1L, "Ops", "hatali", "Kısıtlamanız kaldırıldı.", true, NOW.plusHours(1));

        assertThat(shortChat.getStatus()).isEqualTo(SanctionStatus.LIFTED);
        assertThat(shortChat.getLiftUserMessage()).isEqualTo("Kısıtlamanız kaldırıldı.");
        assertThat(user.isChatRestricted()).isTrue();
        assertThat(user.isListingRestricted()).isTrue();
        assertThat(user.getBannedUntil()).isEqualTo(NOW.plusDays(10));
        assertThat(user.getRestrictionReason()).isEqualTo("uzun");
    }

    @Test
    void accountBlockIsPermanentAndLiftingItReactivatesTheAccount() {
        UserSanction block = service.apply(command(Set.of(), true, null, "Hesabınız kapatıldı."), NOW);

        assertThat(user.getAccountStatus()).isEqualTo(AccountStatus.BLOCKED);
        assertThat(block.blockedActions()).containsExactlyInAnyOrder(RestrictedAction.values());
        assertThat(user.getBannedUntil()).isNull();

        service.lift(block, 1L, "Ops", "itiraz kabul", null, true, NOW.plusDays(1));

        assertThat(user.getAccountStatus()).isEqualTo(AccountStatus.ACTIVE);
        assertThat(user.isChatRestricted()).isFalse();
    }

    @Test
    void liftingNeverReopensAClosedAccount() {
        UserSanction s = service.apply(command(EnumSet.of(RestrictedAction.CHECKOUT), false, NOW.plusDays(1), "x"), NOW);
        user.setAccountStatus(AccountStatus.CLOSED);

        service.lift(s, 1L, "Ops", "r", null, true, NOW.plusHours(1));

        assertThat(user.getAccountStatus()).isEqualTo(AccountStatus.CLOSED);
    }

    @Test
    void actionSanctionWithoutAFutureEndOrScopeIsRejected() {
        assertThatThrownBy(() -> service.apply(command(EnumSet.of(RestrictedAction.SEND_MESSAGE), false, null, "x"), NOW))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(UserErrorCodes.SANCTION_END_MUST_BE_FUTURE.getCode());
        assertThatThrownBy(() -> service.apply(command(EnumSet.of(RestrictedAction.SEND_MESSAGE), false, NOW, "x"), NOW))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(UserErrorCodes.SANCTION_END_MUST_BE_FUTURE.getCode());
        assertThatThrownBy(() -> service.apply(command(Set.of(), false, NOW.plusDays(1), "x"), NOW))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(UserErrorCodes.SANCTION_SCOPE_REQUIRED.getCode());
        assertThatThrownBy(() -> service.apply(command(EnumSet.of(RestrictedAction.SEND_MESSAGE), false, NOW.plusDays(1), " "), NOW))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(UserErrorCodes.SANCTION_MESSAGE_REQUIRED.getCode());
        assertThat(store).isEmpty();
    }

    @Test
    void expiryClosesDueSanctionsClearsTheSnapshotAndNotifies() {
        UserSanction s = service.apply(command(EnumSet.of(RestrictedAction.CREATE_LISTING), false, NOW.plusDays(1), "x"), NOW);

        assertThat(service.expireDue(NOW.plusHours(2))).isZero();
        assertThat(service.expireDue(NOW.plusDays(1))).isEqualTo(1);

        assertThat(s.getStatus()).isEqualTo(SanctionStatus.EXPIRED);
        assertThat(user.isListingRestricted()).isFalse();
        assertThat(user.getBannedUntil()).isNull();
        verify(events).publishEvent((Object) argThat((Object e) -> e instanceof UserSanctionChangedEvent c
                && c.change() == Change.EXPIRED && c.notifyUser()));
    }

    @Test
    void changeEndMovesTheEndAndRejectsAPastOne() {
        UserSanction s = service.apply(command(EnumSet.of(RestrictedAction.MAKE_OFFER), false, NOW.plusDays(1), "x"), NOW);

        service.changeEnd(s, NOW.plusDays(5), "Ops: tekrarladi", NOW.plusHours(1));

        assertThat(s.getEndsAt()).isEqualTo(NOW.plusDays(5));
        assertThat(user.getBannedUntil()).isEqualTo(NOW.plusDays(5));
        assertThat(s.getInternalNote()).isEqualTo("internal\nOps: tekrarladi");
        assertThatThrownBy(() -> service.changeEnd(s, NOW.minusDays(1), null, NOW))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(UserErrorCodes.SANCTION_END_MUST_BE_FUTURE.getCode());
    }

    @Test
    void complaintLiftOnlyTouchesThatComplaintsSanctions() {
        SanctionCommand fromComplaint = new SanctionCommand(user, EnumSet.allOf(RestrictedAction.class), false,
                NOW.plusDays(7), SanctionSource.COMPLAINT, SanctionReasonCategory.COMPLAINT_DECISION, "karar",
                "HARASSMENT", "c-9", null, null, null, "complaint:c-9", false);
        UserSanction complaintBan = service.apply(fromComplaint, NOW);
        UserSanction adminBan = service.apply(command(EnumSet.of(RestrictedAction.CHECKOUT), false, NOW.plusDays(2), "y"), NOW);

        assertThat(service.liftForComplaint("c-9", "appeal approved", NOW.plusHours(1))).isTrue();

        assertThat(complaintBan.getStatus()).isEqualTo(SanctionStatus.LIFTED);
        assertThat(adminBan.getStatus()).isEqualTo(SanctionStatus.ACTIVE);
        verify(events).publishEvent(new UserSanctionChangedEvent(complaintBan.getId(), 5L, Change.LIFTED, false));
        assertThat(service.liftForComplaint("c-9", "again", NOW.plusHours(2))).isFalse();
    }

    @Test
    void pendingBlockWhoseEndPassedIsRejectedBySystemWithoutTouchingTheUser() {
        UserSanction pending = service.propose(command(Set.of(), true, NOW.plusHours(2), "Hesabiniz kapatildi."), NOW);
        UserSanction later = service.propose(command(Set.of(), true, NOW.plusDays(5), "Hesabiniz kapatildi."), NOW);

        List<UserSanction> stale = service.rejectStalePending(NOW.plusHours(3));

        assertThat(stale).containsExactly(pending);
        assertThat(pending.getStatus()).isEqualTo(SanctionStatus.REJECTED);
        assertThat(pending.getDecidedByLabel()).isEqualTo(UserSanctionService.SYSTEM_ACTOR);
        assertThat(pending.getDecisionNote()).isEqualTo(UserSanctionService.STALE_PENDING_NOTE);
        assertThat(later.getStatus()).isEqualTo(SanctionStatus.PENDING_APPROVAL);
        assertThat(user.getAccountStatus()).isEqualTo(AccountStatus.ACTIVE);
        verifyNoInteractions(events);
    }
}
