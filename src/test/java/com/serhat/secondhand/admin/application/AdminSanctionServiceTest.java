package com.serhat.secondhand.admin.application;

import com.serhat.secondhand.admin.config.AdminSanctionProperties;
import com.serhat.secondhand.admin.dto.AdminSanctionDecisionRequest;
import com.serhat.secondhand.admin.dto.AdminSanctionLiftRequest;
import com.serhat.secondhand.admin.policy.SanctionEscalationPolicy;
import com.serhat.secondhand.admin.dto.AdminSanctionRequest;
import com.serhat.secondhand.admin.entity.AdminAccount;
import com.serhat.secondhand.admin.util.AdminErrorCodes;
import com.serhat.secondhand.admin.validator.AdminSanctionValidator;
import com.serhat.secondhand.auth.application.AccessRevocationService;
import com.serhat.secondhand.complaint.Complaint;
import com.serhat.secondhand.complaint.repository.ComplaintRepository;
import com.serhat.secondhand.core.audit.service.AuditLogService;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.listing.application.common.ListingModerationService;
import com.serhat.secondhand.order.repository.OrderRepository;
import com.serhat.secondhand.support.repository.SupportRequestRepository;
import com.serhat.secondhand.user.InMemorySanctionRepository;
import com.serhat.secondhand.user.application.UserRestrictionService;
import com.serhat.secondhand.user.application.UserSanctionService;
import com.serhat.secondhand.user.application.event.UserBannedEvent;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AdminSanctionServiceTest {

    private final List<UserSanction> store = new ArrayList<>();
    private final UserSanctionRepository sanctionRepository = InMemorySanctionRepository.create(store);
    private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
    private final UserRepository users = mock(UserRepository.class);
    private final ComplaintRepository complaints = mock(ComplaintRepository.class);
    private final ListingModerationService listings = mock(ListingModerationService.class);
    private final AccessRevocationService revocation = mock(AccessRevocationService.class);
    private final AuditLogService audit = mock(AuditLogService.class);
    private final AdminTaskService tasks = mock(AdminTaskService.class);
    private final AdminTaskCreationService newTasks = mock(AdminTaskCreationService.class);
    private final AdminSanctionProperties properties = new AdminSanctionProperties();
    private final AdminSanctionService service = new AdminSanctionService(
            users,
            sanctionRepository,
            new UserSanctionService(sanctionRepository, mock(UserRestrictionService.class), events),
            new AdminSanctionValidator(complaints, mock(SupportRequestRepository.class), mock(OrderRepository.class)),
            listings, revocation, events, audit,
            new SanctionEscalationPolicy(sanctionRepository, properties), tasks, newTasks, properties);
    private final AdminAccount admin = AdminAccount.builder().id(3L).adminNo("ADM-3").email("ops@secondhand.local")
            .fullName("Ops Admin").build();
    private final AdminAccount second = AdminAccount.builder().id(4L).adminNo("ADM-4").email("lead@secondhand.local")
            .fullName("Lead Admin").build();
    private final AdminSanctionDecisionRequest note = new AdminSanctionDecisionRequest("Kart testleri doğrulandı");
    private final User target = User.builder().id(7L).email("t@secondhand.local").accountStatus(AccountStatus.ACTIVE).build();

    AdminSanctionServiceTest() {
        when(users.findById(7L)).thenReturn(Optional.of(target));
    }

    private static AdminSanctionRequest request(Set<RestrictedAction> actions, boolean block, LocalDateTime end,
                                                String complaintId, boolean suspendListings) {
        return new AdminSanctionRequest(actions, block, end, SanctionReasonCategory.FRAUD_RISK,
                "Hesabınızda şüpheli işlemler tespit edildi.", "Kart testleri", complaintId, null, null, suspendListings);
    }

    @Test
    void accountBlockWaitsForASecondAdminAndRestrictsNothingMeanwhile() {
        var dto = service.apply(7L, request(null, true, null, null, false), admin);

        assertThat(dto.status()).isEqualTo(SanctionStatus.PENDING_APPROVAL);
        assertThat(dto.effective()).isFalse();
        assertThat(target.getAccountStatus()).isEqualTo(AccountStatus.ACTIVE);
        verifyNoInteractions(listings, revocation);
        verify(events, never()).publishEvent(any(Object.class));
        verify(newTasks).createSanctionApprovalTask(eq(dto.id()), eq(dto.sanctionNo()), eq("t@secondhand.local"),
                eq("FRAUD_RISK"), eq(3L), any());
        verify(audit).logAdminAction(eq(3L), any(), startsWith("USER_SANCTION_REQUESTED:"), any(), any());
    }

    @Test
    void secondAdminApprovalStartsTheBlockWithItsSideEffects() {
        var pending = service.apply(7L, request(null, true, null, null, false), admin);

        var approved = service.approve(pending.id(), note, second);

        assertThat(approved.status()).isEqualTo(SanctionStatus.ACTIVE);
        assertThat(approved.effective()).isTrue();
        assertThat(approved.decidedByLabel()).isEqualTo("Lead Admin (ADM-4)");
        assertThat(target.getAccountStatus()).isEqualTo(AccountStatus.BLOCKED);
        verify(listings).suspendAllActive(7L);
        verify(revocation).revokeAllAccess(target);
        verify(events).publishEvent(new UserBannedEvent(7L, true));
        verify(tasks).closeSanctionApprovalTaskByAdmin(eq(pending.id()), eq(second), startsWith("Onaylandı"));
    }

    @Test
    void requesterCannotApproveButMayWithdraw() {
        var pending = service.apply(7L, request(null, true, null, null, false), admin);

        assertThatThrownBy(() -> service.approve(pending.id(), note, admin))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(AdminErrorCodes.ADMIN_SANCTION_SELF_APPROVAL.getCode());
        assertThat(target.getAccountStatus()).isEqualTo(AccountStatus.ACTIVE);

        var withdrawn = service.reject(pending.id(), note, admin);

        assertThat(withdrawn.status()).isEqualTo(SanctionStatus.REJECTED);
        verify(audit).logAdminAction(eq(3L), any(), startsWith("USER_SANCTION_WITHDRAWN:"), any(), any());
        verifyNoInteractions(listings, revocation);
        assertThatThrownBy(() -> service.approve(pending.id(), note, second))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(AdminErrorCodes.ADMIN_SANCTION_NOT_PENDING.getCode());
    }

    @Test
    void lighterThanPolicyIsRecordedAsDeviation() {
        var chatOnly = service.apply(7L, new AdminSanctionRequest(Set.of(RestrictedAction.SEND_MESSAGE), false,
                LocalDateTime.now().plusDays(1), SanctionReasonCategory.OFF_PLATFORM_TRADING, "Mesaj", "Not",
                null, null, null, false), admin);
        var asSuggested = service.apply(7L, new AdminSanctionRequest(
                Set.of(RestrictedAction.SEND_MESSAGE, RestrictedAction.MAKE_OFFER), false,
                LocalDateTime.now().plusDays(14), SanctionReasonCategory.OFF_PLATFORM_TRADING, "Mesaj", "Not",
                null, null, null, false), admin);

        assertThat(chatOnly.policyFollowed()).isFalse();
        assertThat(chatOnly.policyLevel()).isZero();
        // The first sanction now counts: level 1 doubles 7 days to 14.
        assertThat(asSuggested.policyLevel()).isEqualTo(1);
        assertThat(asSuggested.policyFollowed()).isTrue();
    }

    @Test
    void withoutSecondApprovalAccountBlockTakesListingsDownRevokesSessionsAndCancelsOpenSales() {
        properties.setSecondApproval(false);
        var dto = service.apply(7L, request(null, true, null, null, false), admin);

        assertThat(dto.accountBlock()).isTrue();
        assertThat(dto.effective()).isTrue();
        assertThat(dto.createdByLabel()).isEqualTo("Ops Admin (ADM-3)");
        assertThat(target.getAccountStatus()).isEqualTo(AccountStatus.BLOCKED);
        verify(listings).suspendAllActive(7L);
        verify(revocation).revokeAllAccess(target);
        verify(events).publishEvent(new UserBannedEvent(7L, true));
        verify(audit).logAdminAction(eq(3L), eq("ops@secondhand.local"), startsWith("USER_SANCTION_APPLIED:SNC-"),
                eq("user:7(t@secondhand.local)"), eq("Kart testleri"));
    }

    @Test
    void chatRestrictionHasNoBanSideEffectsUnlessListingsAreTakenDown() {
        service.apply(7L, request(Set.of(RestrictedAction.SEND_MESSAGE), false, LocalDateTime.now().plusDays(3), null, false), admin);

        assertThat(target.getAccountStatus()).isEqualTo(AccountStatus.ACTIVE);
        verifyNoInteractions(listings, revocation);
        verify(events, never()).publishEvent(any(UserBannedEvent.class));

        service.apply(7L, request(Set.of(RestrictedAction.CREATE_LISTING), false, LocalDateTime.now().plusDays(3), null, true), admin);
        verify(listings).suspendAllActive(7L);
    }

    @Test
    void restrictionWithoutScopeOrFutureEndIsRejected() {
        assertThatThrownBy(() -> service.apply(7L, request(Set.of(), false, LocalDateTime.now().plusDays(1), null, false), admin))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(AdminErrorCodes.ADMIN_SANCTION_SCOPE_REQUIRED.getCode());
        for (LocalDateTime end : new LocalDateTime[]{null, LocalDateTime.now().minusMinutes(5)}) {
            assertThatThrownBy(() -> service.apply(7L, request(Set.of(RestrictedAction.SEND_MESSAGE), false, end, null, false), admin))
                    .isInstanceOf(BusinessException.class)
                    .extracting("errorCode").isEqualTo(AdminErrorCodes.ADMIN_RESTRICTION_END_REQUIRED.getCode());
        }
        assertThat(store).isEmpty();
        assertThat(target.getBannedUntil()).isNull();
    }

    @Test
    void complaintLinkMustConcernTheUser() {
        User other = User.builder().id(99L).build();
        when(complaints.findById("c-1")).thenReturn(Optional.of(
                Complaint.builder().id("c-1").complainer(other).complainedUser(other).build()));

        assertThatThrownBy(() -> service.apply(7L,
                request(Set.of(RestrictedAction.SEND_MESSAGE), false, LocalDateTime.now().plusDays(1), "c-1", false), admin))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(AdminErrorCodes.ADMIN_SANCTION_LINK_INVALID.getCode());
        assertThat(store).isEmpty();
    }

    @Test
    void liftingTwiceFailsWithNotActive() {
        var dto = service.apply(7L, request(Set.of(RestrictedAction.CHECKOUT), false, LocalDateTime.now().plusDays(1), null, false), admin);
        var lift = new AdminSanctionLiftRequest("Yanlış kişi", "Kısıtlama hatayla uygulanmıştı.");

        var lifted = service.lift(dto.id(), lift, admin);

        assertThat(lifted.status()).isEqualTo(SanctionStatus.LIFTED);
        assertThat(lifted.liftedByLabel()).isEqualTo("Ops Admin (ADM-3)");
        assertThatThrownBy(() -> service.lift(dto.id(), lift, admin))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(AdminErrorCodes.ADMIN_SANCTION_NOT_ACTIVE.getCode());
    }
}
