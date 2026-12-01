package com.serhat.secondhand.user;

import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.user.application.UserRestrictionService;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import com.serhat.secondhand.user.domain.entity.enums.SanctionSource;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import com.serhat.secondhand.user.domain.repository.UserRepository.RestrictionState;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;
import com.serhat.secondhand.user.util.RestrictionErrorCodes;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class UserRestrictionServiceTest {

    private static final long USER = 9L;
    private static final String KEY = "v4:user:restriction:9";

    private final StringRedisTemplate redis = mock(StringRedisTemplate.class);
    @SuppressWarnings("unchecked")
    private final ValueOperations<String, String> values = mock(ValueOperations.class);
    private final UserRepository users = mock(UserRepository.class);
    private final UserSanctionRepository sanctions = mock(UserSanctionRepository.class);
    private final UserRestrictionService service = new UserRestrictionService(redis, users, sanctions);

    UserRestrictionServiceTest() {
        when(redis.opsForValue()).thenReturn(values);
        account(AccountStatus.ACTIVE);
        when(sanctions.findByUser_IdAndStatus(USER, SanctionStatus.ACTIVE)).thenReturn(List.of());
    }

    private void account(AccountStatus status) {
        RestrictionState state = mock(RestrictionState.class);
        when(state.getAccountStatus()).thenReturn(status);
        when(users.findRestrictionStateById(USER)).thenReturn(Optional.of(state));
    }

    private static UserSanction sanction(Set<RestrictedAction> actions, boolean accountBlock, LocalDateTime end) {
        UserSanction s = UserSanction.builder().id(UUID.randomUUID()).sanctionNo("SNC-1")
                .accountBlock(accountBlock).source(SanctionSource.ADMIN)
                .reasonCategory(SanctionReasonCategory.SPAM).userMessage("Spam")
                .status(SanctionStatus.ACTIVE).startsAt(LocalDateTime.now().minusHours(1)).endsAt(end).build();
        s.setBlockedActions(accountBlock ? EnumSet.allOf(RestrictedAction.class) : actions);
        return s;
    }

    private void running(UserSanction... list) {
        when(sanctions.findByUser_IdAndStatus(USER, SanctionStatus.ACTIVE)).thenReturn(List.of(list));
    }

    private void tempBanned() {
        running(sanction(EnumSet.allOf(RestrictedAction.class), false, LocalDateTime.now().plusDays(3)));
    }

    @ParameterizedTest
    @EnumSource(RestrictedAction.class)
    void fullTemporaryBanBlocksEveryRestrictedAction(RestrictedAction action) {
        tempBanned();
        assertThat(service.check(USER, action).isError()).isTrue();
    }

    @Test
    void chatOnlySanctionDoesNotBlockOffersOrCheckout() {
        running(sanction(EnumSet.of(RestrictedAction.SEND_MESSAGE), false, LocalDateTime.now().plusDays(3)));

        assertThat(service.check(USER, RestrictedAction.SEND_MESSAGE).isError()).isTrue();
        assertThat(service.check(USER, RestrictedAction.CHECKOUT).isSuccess()).isTrue();
        assertThat(service.check(USER, RestrictedAction.MAKE_OFFER).isSuccess()).isTrue();
        assertThat(service.check(USER, RestrictedAction.CREATE_LISTING).isSuccess()).isTrue();
    }

    @Test
    void overlappingSanctionsKeepEachActionsLongestEnd() {
        LocalDateTime soon = LocalDateTime.now().plusDays(1);
        LocalDateTime later = LocalDateTime.now().plusDays(10);
        running(sanction(EnumSet.of(RestrictedAction.SEND_MESSAGE), false, soon),
                sanction(EnumSet.of(RestrictedAction.SEND_MESSAGE, RestrictedAction.CREATE_LISTING), false, later));

        var status = service.status(USER);

        assertThat(status.bannedUntil()).isEqualTo(later);
        assertThat(status.canSendMessages()).isFalse();
        assertThat(status.canCreateListings()).isFalse();
        assertThat(status.canCheckout()).isTrue();
        assertThat(status.sanctions()).hasSize(2);
    }

    @Test
    void errorCodeNamesTheBlockedAction() {
        tempBanned();
        assertThat(service.check(USER, RestrictedAction.CHECKOUT).getErrorCode())
                .isEqualTo(RestrictionErrorCodes.ACCOUNT_RESTRICTED_CHECKOUT.getCode());
        assertThatThrownBy(() -> service.require(USER, RestrictedAction.SEND_MESSAGE))
                .isInstanceOf(BusinessException.class);
    }

    @ParameterizedTest
    @EnumSource(RestrictedAction.class)
    void sanctionPastItsEndBlocksNothingEvenBeforeExpiryRuns(RestrictedAction action) {
        running(sanction(EnumSet.allOf(RestrictedAction.class), false, LocalDateTime.now().minusMinutes(1)));
        assertThat(service.check(USER, action).isSuccess()).isTrue();
    }

    @Test
    void blockedAccountIsRestrictedWithoutAnEndDate() {
        account(AccountStatus.BLOCKED);
        assertThat(service.check(USER, RestrictedAction.SEND_MESSAGE).isError()).isTrue();
        assertThat(service.status(USER).permanent()).isTrue();
    }

    @Test
    void accountBlockSanctionBlocksEvenBeforeTheStatusSnapshot() {
        running(sanction(Set.of(), true, null));
        assertThat(service.check(USER, RestrictedAction.CHECKOUT).isError()).isTrue();
    }

    @Test
    void cleanUserIsCachedAsUnrestrictedForTenMinutes() {
        assertThat(service.check(USER, RestrictedAction.MAKE_OFFER).isSuccess()).isTrue();
        verify(values).set(KEY, "none", Duration.ofMinutes(10));
    }

    @Test
    void restrictionIsCachedUntilItsFirstEnd() {
        running(sanction(EnumSet.of(RestrictedAction.SEND_MESSAGE), false, LocalDateTime.now().plusDays(1)),
                sanction(EnumSet.of(RestrictedAction.CHECKOUT), false, LocalDateTime.now().plusDays(3)));

        service.check(USER, RestrictedAction.MAKE_OFFER);

        verify(values).set(eq(KEY), startsWith("0|"), argThat((Duration ttl) ->
                ttl.compareTo(Duration.ofHours(23)) > 0 && ttl.compareTo(Duration.ofDays(1)) <= 0));
    }

    @Test
    void cachedRestrictionIsUsedWithoutTouchingPostgres() {
        long until = java.time.ZonedDateTime.now().plusDays(1).toInstant().toEpochMilli();
        when(values.get(KEY)).thenReturn("0|" + until + "|0|0|0");

        assertThat(service.check(USER, RestrictedAction.SEND_MESSAGE).isError()).isTrue();
        assertThat(service.check(USER, RestrictedAction.CHECKOUT).isSuccess()).isTrue();
        verifyNoInteractions(users, sanctions);
    }

    @Test
    void oldFormatCacheEntryIsIgnoredAndReloaded() {
        long until = java.time.ZonedDateTime.now().plusDays(1).toInstant().toEpochMilli();
        when(values.get(KEY)).thenReturn("0|" + until + "|1|1");

        assertThat(service.check(USER, RestrictedAction.CHECKOUT).isSuccess()).isTrue();
        verify(sanctions).findByUser_IdAndStatus(USER, SanctionStatus.ACTIVE);
    }

    @Test
    void redisOutageFallsBackToPostgresInsteadOfLettingTheUserThrough() {
        when(values.get(KEY)).thenThrow(new RedisConnectionFailureException("down"));
        tempBanned();

        assertThat(service.check(USER, RestrictedAction.CREATE_LISTING).isError()).isTrue();
    }

    @Test
    void invalidateDeletesTheEntry() {
        service.invalidate(USER);
        verify(redis).delete(KEY);
    }

    @Test
    void statusOfAnExpiredSanctionIsUnrestricted() {
        running(sanction(EnumSet.allOf(RestrictedAction.class), false, LocalDateTime.now().minusDays(1)));

        var status = service.status(USER);

        assertThat(status.restricted()).isFalse();
        assertThat(status.bannedUntil()).isNull();
        assertThat(status.canSendMessages()).isTrue();
        assertThat(status.sanctions()).isEmpty();
    }
}
