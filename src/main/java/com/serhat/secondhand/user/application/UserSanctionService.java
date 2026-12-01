package com.serhat.secondhand.user.application;

import com.serhat.secondhand.user.application.event.UserSanctionChangedEvent;
import com.serhat.secondhand.user.application.event.UserSanctionChangedEvent.Change;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionReasonCategory;
import com.serhat.secondhand.user.domain.entity.enums.SanctionSource;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;
import com.serhat.secondhand.user.dto.UserSanctionDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDateTime;
import java.time.Year;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/**
 * Owns {@link UserSanction} records: apply, change the end, lift, expire. Every change recomputes the
 * restriction snapshot on {@code users} (account status, chat/listing flags, {@code bannedUntil},
 * {@code restrictionReason}) from the effective records, drops the restriction cache after commit and
 * publishes {@link UserSanctionChangedEvent}. Overlapping sanctions never overwrite each other: lifting
 * one leaves the others running.
 *
 * <p>Side effects of a ban (listing take-down, session revocation, order cancellation) stay with the
 * caller, so this service has no dependency on the listing, auth or order modules.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class UserSanctionService {

    public static final int EXPIRY_BATCH = 200;
    static final int REASON_SNAPSHOT_MAX = 1000;

    private final UserSanctionRepository sanctionRepository;
    private final UserRestrictionService userRestrictionService;
    private final ApplicationEventPublisher eventPublisher;

    /**
     * A new sanction. {@code actions} is ignored for an account block (it covers everything); an action
     * sanction needs at least one action and a future end.
     */
    public record SanctionCommand(
            User user,
            Set<RestrictedAction> actions,
            boolean accountBlock,
            LocalDateTime endsAt,
            SanctionSource source,
            SanctionReasonCategory reasonCategory,
            String userMessage,
            String internalNote,
            String complaintId,
            Long supportRequestId,
            String orderNumber,
            Long adminId,
            String actorLabel,
            boolean notifyUser
    ) {
    }

    @Transactional
    public UserSanction apply(SanctionCommand command, LocalDateTime now) {
        UserSanction sanction = build(command, SanctionStatus.ACTIVE, now);
        sanctionRepository.save(sanction);

        refresh(command.user(), sanction, now);
        eventPublisher.publishEvent(new UserSanctionChangedEvent(sanction.getId(), command.user().getId(),
                Change.APPLIED, command.notifyUser()));
        log.warn("Sanction {} applied to user {} (source={}, account={}, actions={}, until={})",
                sanction.getSanctionNo(), command.user().getId(), command.source(), command.accountBlock(),
                sanction.blockedActions(), command.endsAt());
        return sanction;
    }

    /**
     * Records a sanction that waits for a second admin (PENDING_APPROVAL). It restricts nothing, changes
     * no snapshot and sends nothing to the user until {@link #approve} runs.
     */
    @Transactional
    public UserSanction propose(SanctionCommand command, LocalDateTime now) {
        UserSanction sanction = build(command, SanctionStatus.PENDING_APPROVAL, now);
        sanctionRepository.save(sanction);
        log.info("Sanction {} for user {} waits for a second admin (requested by {})",
                sanction.getSanctionNo(), command.user().getId(), command.actorLabel());
        return sanction;
    }

    /** A second admin approves a pending sanction: it starts now and the user is told. */
    @Transactional
    public UserSanction approve(UserSanction sanction, Long adminId, String actorLabel, String note, LocalDateTime now) {
        requirePending(sanction);
        if (sanction.getEndsAt() != null && !sanction.getEndsAt().isAfter(now)) {
            throw new IllegalArgumentException("The requested end has already passed");
        }
        sanction.setStatus(SanctionStatus.ACTIVE);
        sanction.setStartsAt(now);
        decide(sanction, adminId, actorLabel, note, now);
        sanctionRepository.save(sanction);
        refresh(sanction.getUser(), sanction, now);
        eventPublisher.publishEvent(new UserSanctionChangedEvent(sanction.getId(), sanction.getUser().getId(),
                Change.APPLIED, true));
        log.warn("Sanction {} of user {} approved by {}", sanction.getSanctionNo(), sanction.getUser().getId(), actorLabel);
        return sanction;
    }

    /** A pending sanction is turned down (or withdrawn by its requester); the user never hears of it. */
    @Transactional
    public UserSanction reject(UserSanction sanction, Long adminId, String actorLabel, String note, LocalDateTime now) {
        requirePending(sanction);
        sanction.setStatus(SanctionStatus.REJECTED);
        decide(sanction, adminId, actorLabel, note, now);
        sanctionRepository.save(sanction);
        log.info("Sanction request {} of user {} rejected by {}", sanction.getSanctionNo(),
                sanction.getUser().getId(), actorLabel);
        return sanction;
    }

    private UserSanction build(SanctionCommand command, SanctionStatus status, LocalDateTime now) {
        Objects.requireNonNull(command.user(), "user");
        Objects.requireNonNull(command.reasonCategory(), "reasonCategory");
        Set<RestrictedAction> actions = command.actions() == null ? Set.of() : command.actions();
        if (!command.accountBlock() && actions.isEmpty()) {
            throw new IllegalArgumentException("A sanction must block at least one action");
        }
        if (!command.accountBlock() && (command.endsAt() == null || !command.endsAt().isAfter(now))) {
            throw new IllegalArgumentException("An action sanction needs a future end");
        }
        if (command.userMessage() == null || command.userMessage().isBlank()) {
            throw new IllegalArgumentException("A sanction needs a message for the user");
        }

        UserSanction sanction = UserSanction.builder()
                .id(UUID.randomUUID())
                .sanctionNo(nextSanctionNo())
                .user(command.user())
                .accountBlock(command.accountBlock())
                .source(command.source())
                .reasonCategory(command.reasonCategory())
                .userMessage(command.userMessage().trim())
                .internalNote(blankToNull(command.internalNote()))
                .complaintId(command.complaintId())
                .supportRequestId(command.supportRequestId())
                .orderNumber(blankToNull(command.orderNumber()))
                .status(status)
                .startsAt(now)
                .endsAt(command.endsAt())
                .createdByAdminId(command.adminId())
                .createdByLabel(command.actorLabel())
                .build();
        sanction.setBlockedActions(command.accountBlock() ? Set.of(RestrictedAction.values()) : actions);
        return sanction;
    }

    private static void decide(UserSanction sanction, Long adminId, String actorLabel, String note, LocalDateTime now) {
        sanction.setDecidedByAdminId(adminId);
        sanction.setDecidedByLabel(actorLabel);
        sanction.setDecidedAt(now);
        sanction.setDecisionNote(blankToNull(note));
    }

    /** Moves the end of a running sanction; {@code endsAt} null makes an account block permanent. */
    @Transactional
    public UserSanction changeEnd(UserSanction sanction, LocalDateTime endsAt, String internalNote,
                                  LocalDateTime now) {
        requireActive(sanction);
        if (!sanction.isAccountBlock() && (endsAt == null || !endsAt.isAfter(now))) {
            throw new IllegalArgumentException("An action sanction needs a future end");
        }
        if (endsAt != null && !endsAt.isAfter(now)) {
            throw new IllegalArgumentException("The new end must be in the future");
        }
        sanction.setEndsAt(endsAt);
        if (internalNote != null && !internalNote.isBlank()) {
            String previous = sanction.getInternalNote();
            String merged = previous == null ? internalNote.trim() : previous + "\n" + internalNote.trim();
            sanction.setInternalNote(merged.length() <= 2000 ? merged : merged.substring(merged.length() - 2000));
        }
        sanctionRepository.save(sanction);
        refresh(sanction.getUser(), sanction, now);
        eventPublisher.publishEvent(new UserSanctionChangedEvent(sanction.getId(), sanction.getUser().getId(),
                Change.UPDATED, true));
        return sanction;
    }

    @Transactional
    public UserSanction lift(UserSanction sanction, Long adminId, String actorLabel, String reason,
                             String userMessage, boolean notifyUser, LocalDateTime now) {
        requireActive(sanction);
        sanction.setStatus(SanctionStatus.LIFTED);
        sanction.setLiftedAt(now);
        sanction.setLiftedByAdminId(adminId);
        sanction.setLiftedByLabel(actorLabel);
        sanction.setLiftReason(blankToNull(reason));
        sanction.setLiftUserMessage(blankToNull(userMessage));
        sanctionRepository.save(sanction);
        refresh(sanction.getUser(), sanction, now);
        eventPublisher.publishEvent(new UserSanctionChangedEvent(sanction.getId(), sanction.getUser().getId(),
                Change.LIFTED, notifyUser));
        log.warn("Sanction {} of user {} lifted by {}", sanction.getSanctionNo(), sanction.getUser().getId(), actorLabel);
        return sanction;
    }

    /**
     * Lifts the running sanctions a complaint decision created (approved appeal). Returns false when the
     * complaint has none running, for example because it already ended.
     */
    @Transactional
    public boolean liftForComplaint(String complaintId, String reason, LocalDateTime now) {
        List<UserSanction> running = sanctionRepository.findByComplaintIdAndStatus(complaintId, SanctionStatus.ACTIVE)
                .stream()
                .filter(s -> s.getSource() == SanctionSource.COMPLAINT)
                .toList();
        running.forEach(s -> lift(s, null, "appeal", reason, null, false, now));
        return !running.isEmpty();
    }

    /** Marks every ACTIVE sanction whose end has passed as EXPIRED. Returns how many it closed. */
    @Transactional
    public int expireDue(LocalDateTime now) {
        List<UserSanction> due = sanctionRepository.findDue(SanctionStatus.ACTIVE, now, PageRequest.of(0, EXPIRY_BATCH));
        for (UserSanction sanction : due) {
            sanction.setStatus(SanctionStatus.EXPIRED);
            sanctionRepository.save(sanction);
            refresh(sanction.getUser(), sanction, now);
            eventPublisher.publishEvent(new UserSanctionChangedEvent(sanction.getId(), sanction.getUser().getId(),
                    Change.EXPIRED, true));
        }
        if (!due.isEmpty()) {
            log.info("Expired {} sanction(s)", due.size());
        }
        return due.size();
    }

    /** Decision label and note for a pending request whose end passed before a second admin decided. */
    public static final String SYSTEM_ACTOR = "Sistem";
    public static final String STALE_PENDING_NOTE = "Onay beklenirken kısıtlamanın bitiş tarihi geçti; uygulanmadı.";

    /**
     * Rejects PENDING_APPROVAL requests whose end has already passed: they can no longer be approved and would
     * otherwise wait in the queue forever. Nothing was ever enforced, so nothing is refreshed and no one is notified.
     */
    @Transactional
    public List<UserSanction> rejectStalePending(LocalDateTime now) {
        List<UserSanction> stale = sanctionRepository.findDue(SanctionStatus.PENDING_APPROVAL, now,
                PageRequest.of(0, EXPIRY_BATCH));
        stale.forEach(s -> reject(s, null, SYSTEM_ACTOR, STALE_PENDING_NOTE, now));
        return stale;
    }

    @Transactional(readOnly = true)
    public List<UserSanction> history(Long userId) {
        return sanctionRepository.findByUser_IdOrderByCreatedAtDesc(userId);
    }

    /** The user's own history: requests under review and rejected requests are left out. */
    @Transactional(readOnly = true)
    public List<UserSanction> userHistory(Long userId) {
        return history(userId).stream().filter(s -> s.getStatus().visibleToUser()).toList();
    }

    @Transactional(readOnly = true)
    public List<UserSanction> effective(Long userId, LocalDateTime now) {
        return sanctionRepository.findByUser_IdAndStatus(userId, SanctionStatus.ACTIVE).stream()
                .filter(s -> s.isEffective(now))
                .toList();
    }

    public static UserSanctionDto toUserDto(UserSanction s) {
        return new UserSanctionDto(
                s.getId(),
                s.getSanctionNo(),
                s.blockedActions(),
                s.isAccountBlock(),
                s.getReasonCategory(),
                s.getUserMessage(),
                s.getSource(),
                s.getStatus(),
                s.getComplaintId(),
                s.getStartsAt(),
                s.getEndsAt(),
                s.getSource() != SanctionSource.COMPLAINT);
    }

    /**
     * Rebuilds the snapshot on {@code users} from the effective sanctions, with {@code changed} merged in
     * (it may not be visible to the query yet). The account goes back to ACTIVE only when it was BLOCKED.
     */
    void refresh(User user, UserSanction changed, LocalDateTime now) {
        Map<UUID, UserSanction> byId = new LinkedHashMap<>();
        sanctionRepository.findByUser_IdAndStatus(user.getId(), SanctionStatus.ACTIVE)
                .forEach(s -> byId.put(s.getId(), s));
        byId.put(changed.getId(), changed);
        List<UserSanction> effective = byId.values().stream().filter(s -> s.isEffective(now)).toList();

        boolean accountBlocked = effective.stream().anyMatch(UserSanction::isAccountBlock);
        if (accountBlocked) {
            user.setAccountStatus(AccountStatus.BLOCKED);
        } else if (user.getAccountStatus() == AccountStatus.BLOCKED) {
            user.setAccountStatus(AccountStatus.ACTIVE);
        }
        user.setChatRestricted(effective.stream().anyMatch(s -> s.blocks(RestrictedAction.SEND_MESSAGE)));
        user.setListingRestricted(effective.stream().anyMatch(s -> s.blocks(RestrictedAction.CREATE_LISTING)));
        user.setBannedUntil(effective.stream()
                .map(UserSanction::getEndsAt)
                .filter(Objects::nonNull)
                .max(Comparator.naturalOrder())
                .orElse(null));
        user.setRestrictionReason(effective.stream()
                .max(Comparator.comparing(UserSanction::getStartsAt))
                .map(s -> truncate(s.getUserMessage()))
                .orElse(null));
        invalidateAfterCommit(user.getId());
    }

    private void invalidateAfterCommit(Long userId) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    userRestrictionService.invalidate(userId);
                }
            });
        } else {
            userRestrictionService.invalidate(userId);
        }
    }

    private static void requirePending(UserSanction sanction) {
        if (sanction.getStatus() != SanctionStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("Sanction " + sanction.getSanctionNo() + " is " + sanction.getStatus());
        }
    }

    private static void requireActive(UserSanction sanction) {
        if (sanction.getStatus() != SanctionStatus.ACTIVE) {
            throw new IllegalStateException("Sanction " + sanction.getSanctionNo() + " is " + sanction.getStatus());
        }
    }

    private String nextSanctionNo() {
        return String.format("SNC-%d-%04d", Year.now().getValue(), sanctionRepository.nextSanctionNoSequence());
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static String truncate(String value) {
        return value == null || value.length() <= REASON_SNAPSHOT_MAX ? value : value.substring(0, REASON_SNAPSHOT_MAX);
    }
}
