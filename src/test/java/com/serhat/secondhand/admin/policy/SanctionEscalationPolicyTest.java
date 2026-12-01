package com.serhat.secondhand.admin.policy;

import com.serhat.secondhand.admin.config.AdminSanctionProperties;
import com.serhat.secondhand.user.InMemorySanctionRepository;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import com.serhat.secondhand.user.domain.entity.enums.SanctionSource;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class SanctionEscalationPolicyTest {

    private final List<UserSanction> store = new ArrayList<>();
    private final AdminSanctionProperties properties = new AdminSanctionProperties();
    private final SanctionEscalationPolicy policy = new SanctionEscalationPolicy(InMemorySanctionRepository.create(store), properties);
    private final User user = User.builder().id(7L).build();
    private final LocalDateTime now = LocalDateTime.now();

    private void prior(SanctionStatus status, int daysAgo) {
        UserSanction s = UserSanction.builder().id(UUID.randomUUID()).sanctionNo("SNC-" + store.size())
                .user(user).status(status).source(SanctionSource.ADMIN)
                .reasonCategory(SanctionReasonCategory.SPAM).userMessage("m")
                .startsAt(now.minusDays(daysAgo)).createdAt(now.minusDays(daysAgo)).build();
        s.setBlockedActions(Set.of(RestrictedAction.SEND_MESSAGE));
        store.add(s);
    }

    @Test
    void firstOffenceGetsTheCategoryBase() {
        var r = policy.recommend(7L, SanctionReasonCategory.OFF_PLATFORM_TRADING, now);

        assertThat(r.level()).isZero();
        assertThat(r.actions()).containsExactlyInAnyOrder(RestrictedAction.SEND_MESSAGE, RestrictedAction.MAKE_OFFER);
        assertThat(r.durationDays()).isEqualTo(7);
        assertThat(r.accountBlock()).isFalse();
        assertThat(r.requiresApproval()).isFalse();
    }

    @Test
    void repeatOffencesEscalateUpToAnAccountBlock() {
        prior(SanctionStatus.EXPIRED, 20);
        assertThat(policy.recommend(7L, SanctionReasonCategory.HARASSMENT, now).durationDays()).isEqualTo(6);

        prior(SanctionStatus.ACTIVE, 2);
        var levelTwo = policy.recommend(7L, SanctionReasonCategory.HARASSMENT, now);
        assertThat(levelTwo.level()).isEqualTo(2);
        assertThat(levelTwo.actions()).isEqualTo(EnumSet.allOf(RestrictedAction.class));
        assertThat(levelTwo.durationDays()).isEqualTo(30);
        assertThat(levelTwo.suspendActiveListings()).isTrue();

        prior(SanctionStatus.EXPIRED, 90);
        var levelThree = policy.recommend(7L, SanctionReasonCategory.HARASSMENT, now);
        assertThat(levelThree.accountBlock()).isTrue();
        assertThat(levelThree.durationDays()).isNull();
        assertThat(levelThree.requiresApproval()).isTrue();
        assertThat(levelThree.priorSanctionNos()).hasSize(3);
    }

    @Test
    void liftedRejectedAndOldSanctionsDoNotCount() {
        prior(SanctionStatus.LIFTED, 5);
        prior(SanctionStatus.REJECTED, 5);
        prior(SanctionStatus.PENDING_APPROVAL, 1);
        prior(SanctionStatus.EXPIRED, 200);

        assertThat(policy.recommend(7L, SanctionReasonCategory.SPAM, now).level()).isZero();
    }

    @Test
    void followedMeansAtLeastAsStrongAsTheSuggestion() {
        var r = policy.recommend(7L, SanctionReasonCategory.OFF_PLATFORM_TRADING, now);
        Set<RestrictedAction> both = Set.of(RestrictedAction.SEND_MESSAGE, RestrictedAction.MAKE_OFFER);

        assertThat(SanctionEscalationPolicy.followed(r, both, false, now.plusDays(7), now)).isTrue();
        assertThat(SanctionEscalationPolicy.followed(r, Set.of(RestrictedAction.SEND_MESSAGE), false, now.plusDays(7), now)).isFalse();
        assertThat(SanctionEscalationPolicy.followed(r, both, false, now.plusDays(3), now)).isFalse();
        assertThat(SanctionEscalationPolicy.followed(r, Set.of(), true, null, now)).isTrue();

        var fraud = policy.recommend(7L, SanctionReasonCategory.FRAUD_RISK, now);
        assertThat(SanctionEscalationPolicy.followed(fraud, EnumSet.allOf(RestrictedAction.class), false, now.plusDays(90), now)).isFalse();
    }

    @Test
    void approvalCanBeSwitchedOff() {
        properties.setSecondApproval(false);
        assertThat(policy.recommend(7L, SanctionReasonCategory.FRAUD_RISK, now).requiresApproval()).isFalse();
        assertThat(policy.requiresApproval(true)).isFalse();
    }
}
