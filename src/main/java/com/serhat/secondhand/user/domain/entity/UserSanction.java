package com.serhat.secondhand.user.domain.entity;

import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import com.serhat.secondhand.user.domain.entity.enums.SanctionSource;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.Set;
import java.util.UUID;

/**
 * One moderation restriction on a user: what it blocks, why, until when, what it is linked to and who
 * applied or lifted it. Enforcement ({@code UserRestrictionService}) reads the ACTIVE rows; the
 * restriction columns on {@code users} are a snapshot recomputed by {@code UserSanctionService}.
 * An account block covers every action and may be permanent ({@code endsAt} null); an action
 * sanction always has an end.
 */
@Entity
@Table(name = "user_sanctions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@ToString(exclude = "user")
public class UserSanction {

    @Id
    private UUID id;

    @Column(name = "sanction_no", nullable = false, unique = true, length = 32)
    private String sanctionNo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "block_chat", nullable = false)
    private boolean blockChat;

    @Column(name = "block_listing", nullable = false)
    private boolean blockListing;

    @Column(name = "block_offer", nullable = false)
    private boolean blockOffer;

    @Column(name = "block_checkout", nullable = false)
    private boolean blockCheckout;

    @Column(name = "account_block", nullable = false)
    private boolean accountBlock;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private SanctionSource source;

    @Enumerated(EnumType.STRING)
    @Column(name = "reason_category", nullable = false, length = 40)
    private SanctionReasonCategory reasonCategory;

    @Column(name = "user_message", nullable = false, length = 1000)
    private String userMessage;

    @Column(name = "internal_note", length = 2000)
    private String internalNote;

    @Column(name = "complaint_id", length = 36)
    private String complaintId;

    @Column(name = "support_request_id")
    private Long supportRequestId;

    @Column(name = "order_number", length = 50)
    private String orderNumber;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private SanctionStatus status = SanctionStatus.ACTIVE;

    @Column(name = "starts_at", nullable = false)
    private LocalDateTime startsAt;

    @Column(name = "ends_at")
    private LocalDateTime endsAt;

    @Column(name = "created_by_admin_id")
    private Long createdByAdminId;

    @Column(name = "created_by_label", length = 160)
    private String createdByLabel;

    @Column(name = "lifted_at")
    private LocalDateTime liftedAt;

    @Column(name = "lifted_by_admin_id")
    private Long liftedByAdminId;

    @Column(name = "lifted_by_label", length = 160)
    private String liftedByLabel;

    @Column(name = "lift_reason", length = 2000)
    private String liftReason;

    @Column(name = "lift_user_message", length = 1000)
    private String liftUserMessage;

    /** Take the user's active listings down when the sanction starts (applied or approved). */
    @Column(name = "suspend_listings", nullable = false)
    private boolean suspendListings;

    /** Escalation level the admin policy suggested (0 = first offence in the window). */
    @Column(name = "policy_level")
    private Integer policyLevel;

    /** False when the admin chose a lighter scope or a shorter end than the policy suggested. */
    @Column(name = "policy_followed")
    private Boolean policyFollowed;

    /** The second admin who approved or rejected a PENDING_APPROVAL request. */
    @Column(name = "decided_by_admin_id")
    private Long decidedByAdminId;

    @Column(name = "decided_by_label", length = 160)
    private String decidedByLabel;

    @Column(name = "decided_at")
    private LocalDateTime decidedAt;

    @Column(name = "decision_note", length = 2000)
    private String decisionNote;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Version
    private Long version;

    /** True while it restricts the user at {@code now}. */
    public boolean isEffective(LocalDateTime now) {
        return status == SanctionStatus.ACTIVE && (endsAt == null || endsAt.isAfter(now));
    }

    public boolean blocks(RestrictedAction action) {
        if (accountBlock) {
            return true;
        }
        return switch (action) {
            case SEND_MESSAGE -> blockChat;
            case CREATE_LISTING -> blockListing;
            case MAKE_OFFER -> blockOffer;
            case CHECKOUT -> blockCheckout;
        };
    }

    public Set<RestrictedAction> blockedActions() {
        Set<RestrictedAction> actions = EnumSet.noneOf(RestrictedAction.class);
        for (RestrictedAction action : RestrictedAction.values()) {
            if (blocks(action)) {
                actions.add(action);
            }
        }
        return actions;
    }

    public void setBlockedActions(Set<RestrictedAction> actions) {
        blockChat = actions.contains(RestrictedAction.SEND_MESSAGE);
        blockListing = actions.contains(RestrictedAction.CREATE_LISTING);
        blockOffer = actions.contains(RestrictedAction.MAKE_OFFER);
        blockCheckout = actions.contains(RestrictedAction.CHECKOUT);
    }
}
