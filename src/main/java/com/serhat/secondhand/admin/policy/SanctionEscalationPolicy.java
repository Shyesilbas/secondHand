package com.serhat.secondhand.admin.policy;

import com.serhat.secondhand.admin.config.AdminSanctionProperties;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Suggests a sanction for a reason category and the user's record. Advisory: the admin may choose
 * otherwise, and {@link #followed} records whether they did.
 * <ul>
 *   <li>Each category has a base scope and duration ({@link #BASE}).</li>
 *   <li>Earlier sanctions inside {@code app.admin.sanction.repeat-window} (ACTIVE or EXPIRED, any
 *       source; lifted, pending and rejected ones do not count) raise the level: 1 doubles the
 *       duration, 2 blocks every action for 30 days and takes listings down, 3 or more suggests an
 *       account block.</li>
 *   <li>An account block needs a second admin when {@code app.admin.sanction.second-approval} is on.</li>
 * </ul>
 */
@Component
@RequiredArgsConstructor
public class SanctionEscalationPolicy {

    public static final int MAX_LEVEL = 3;
    static final int LEVEL_TWO_DAYS = 30;

    /** Base suggestion per category; {@code days == null} means a permanent account block. */
    record Base(Set<RestrictedAction> actions, boolean accountBlock, Integer days, boolean suspendListings) {
    }

    static final Map<SanctionReasonCategory, Base> BASE = new EnumMap<>(SanctionReasonCategory.class);

    static {
        BASE.put(SanctionReasonCategory.HARASSMENT, new Base(EnumSet.of(RestrictedAction.SEND_MESSAGE), false, 3, false));
        BASE.put(SanctionReasonCategory.SPAM,
                new Base(EnumSet.of(RestrictedAction.SEND_MESSAGE, RestrictedAction.CREATE_LISTING), false, 3, false));
        BASE.put(SanctionReasonCategory.OFF_PLATFORM_TRADING,
                new Base(EnumSet.of(RestrictedAction.SEND_MESSAGE, RestrictedAction.MAKE_OFFER), false, 7, false));
        BASE.put(SanctionReasonCategory.PROHIBITED_LISTING,
                new Base(EnumSet.of(RestrictedAction.CREATE_LISTING), false, 7, true));
        BASE.put(SanctionReasonCategory.PAYMENT_ABUSE,
                new Base(EnumSet.of(RestrictedAction.CHECKOUT, RestrictedAction.MAKE_OFFER), false, 14, false));
        BASE.put(SanctionReasonCategory.FRAUD_RISK, new Base(EnumSet.allOf(RestrictedAction.class), true, null, true));
        BASE.put(SanctionReasonCategory.COMPLAINT_DECISION,
                new Base(EnumSet.allOf(RestrictedAction.class), false, 7, false));
        BASE.put(SanctionReasonCategory.POLICY_VIOLATION, new Base(
                EnumSet.of(RestrictedAction.SEND_MESSAGE, RestrictedAction.CREATE_LISTING, RestrictedAction.MAKE_OFFER),
                false, 7, false));
        BASE.put(SanctionReasonCategory.OTHER, new Base(EnumSet.of(RestrictedAction.SEND_MESSAGE), false, 3, false));
    }

    public record Recommendation(
            SanctionReasonCategory reasonCategory,
            Set<RestrictedAction> actions,
            boolean accountBlock,
            Integer durationDays,
            boolean suspendActiveListings,
            int level,
            int priorCount,
            List<String> priorSanctionNos,
            long windowDays,
            boolean requiresApproval
    ) {
    }

    private final UserSanctionRepository sanctionRepository;
    private final AdminSanctionProperties properties;

    public Recommendation recommend(Long userId, SanctionReasonCategory category, LocalDateTime now) {
        List<UserSanction> prior = priorOffences(userId, now);
        int level = Math.min(prior.size(), MAX_LEVEL);
        Base base = BASE.getOrDefault(category, BASE.get(SanctionReasonCategory.OTHER));

        Set<RestrictedAction> actions = EnumSet.copyOf(base.actions());
        boolean accountBlock = base.accountBlock();
        Integer days = base.days();
        boolean suspend = base.suspendListings();
        if (!accountBlock) {
            switch (level) {
                case 0 -> { }
                case 1 -> days = days * 2;
                case 2 -> {
                    actions = EnumSet.allOf(RestrictedAction.class);
                    days = Math.max(days * 2, LEVEL_TWO_DAYS);
                    suspend = true;
                }
                default -> {
                    actions = EnumSet.allOf(RestrictedAction.class);
                    accountBlock = true;
                    days = null;
                    suspend = true;
                }
            }
        }
        return new Recommendation(category, actions, accountBlock, days, suspend, level, prior.size(),
                prior.stream().map(UserSanction::getSanctionNo).toList(),
                properties.getRepeatWindow().toDays(),
                accountBlock && properties.isSecondApproval());
    }

    /** True when the chosen sanction is at least as strong as the suggestion. */
    public static boolean followed(Recommendation r, Set<RestrictedAction> actions, boolean accountBlock,
                                   LocalDateTime endsAt, LocalDateTime now) {
        if (accountBlock) {
            return true;
        }
        if (r.accountBlock()) {
            return false;
        }
        if (actions == null || !actions.containsAll(r.actions())) {
            return false;
        }
        // One hour of slack so a date picked on the form for "7 days" still counts as 7 days.
        return endsAt != null && !endsAt.isBefore(now.plusDays(r.durationDays()).minusHours(1));
    }

    public boolean requiresApproval(boolean accountBlock) {
        return accountBlock && properties.isSecondApproval();
    }

    private List<UserSanction> priorOffences(Long userId, LocalDateTime now) {
        LocalDateTime since = now.minus(properties.getRepeatWindow());
        return sanctionRepository.findByUser_IdOrderByCreatedAtDesc(userId).stream()
                .filter(s -> s.getStatus() == SanctionStatus.ACTIVE || s.getStatus() == SanctionStatus.EXPIRED)
                .filter(s -> s.getStartsAt() != null && !s.getStartsAt().isBefore(since))
                .toList();
    }
}
