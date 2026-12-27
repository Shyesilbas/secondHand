package com.serhat.secondhand.user.application;

import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.redis.RedisKeys;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.user.domain.entity.UserSanction;
import com.serhat.secondhand.user.domain.entity.enums.AccountStatus;
import com.serhat.secondhand.user.domain.entity.enums.RestrictedAction;
import com.serhat.secondhand.user.domain.entity.enums.SanctionStatus;
import com.serhat.secondhand.user.domain.repository.UserRepository;
import com.serhat.secondhand.user.domain.repository.UserRepository.RestrictionState;
import com.serhat.secondhand.user.domain.repository.UserSanctionRepository;
import com.serhat.secondhand.user.dto.RestrictionStatusDto;
import com.serhat.secondhand.user.util.RestrictionErrorCodes;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import com.serhat.secondhand.user.dto.UserSanctionDto;

/**
 * Moderation restrictions on the hot path. PostgreSQL is the source of truth: the ACTIVE rows of
 * {@code user_sanctions} plus a {@code BLOCKED} account status. {@link RedisKeys#userRestriction} caches each user's
 * state: a restricted entry lives until its earliest end, an unrestricted one (or a block) for
 * {@link #UNRESTRICTED_TTL}. {@code UserSanctionService} calls {@link #invalidate} after every change.
 * A cache miss or a Redis outage reads PostgreSQL, so a lost key never lifts a ban.
 *
 * <p>Each action has its own end, so a three-day chat restriction never blocks checkout and a
 * shorter sanction never cuts a longer one short.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class UserRestrictionService {

    static final Duration UNRESTRICTED_TTL = Duration.ofMinutes(10);
    static final String UNRESTRICTED = "none";
    private static final RestrictedAction[] ACTIONS = RestrictedAction.values();

    private final StringRedisTemplate redisTemplate;
    private final UserRepository userRepository;
    private final UserSanctionRepository sanctionRepository;

    /** Current restriction snapshot: an account block, or the end of each blocked action (null = free). */
    public record Restriction(boolean blocked, Map<RestrictedAction, LocalDateTime> until) {
        static final Restriction NONE = new Restriction(false, Map.of());

        LocalDateTime endOf(RestrictedAction action) {
            return until.get(action);
        }

        boolean active(LocalDateTime now) {
            return blocked || until.values().stream().anyMatch(end -> end != null && end.isAfter(now));
        }

        boolean blocks(RestrictedAction action, LocalDateTime now) {
            if (blocked) {
                return true;
            }
            LocalDateTime end = until.get(action);
            return end != null && end.isAfter(now);
        }

        /** Last end among the running action restrictions. */
        LocalDateTime lastEnd(LocalDateTime now) {
            return until.values().stream().filter(e -> e != null && e.isAfter(now))
                    .max(Comparator.naturalOrder()).orElse(null);
        }

        LocalDateTime firstEnd(LocalDateTime now) {
            return until.values().stream().filter(e -> e != null && e.isAfter(now))
                    .min(Comparator.naturalOrder()).orElse(null);
        }
    }

    public Result<Void> check(Long userId, RestrictedAction action) {
        Restriction restriction = current(userId);
        if (restriction.blocks(action, LocalDateTime.now())) {
            log.info("Restricted user {} blocked from {}", userId, action);
            return Result.error(errorFor(action));
        }
        return Result.success();
    }

    public RestrictionStatusDto status(Long userId) {
        Restriction r = current(userId);
        LocalDateTime now = LocalDateTime.now();
        boolean active = r.active(now);
        List<UserSanctionDto> sanctions = active
                ? sanctionRepository.findByUser_IdAndStatus(userId, SanctionStatus.ACTIVE).stream()
                        .filter(s -> s.isEffective(now))
                        .sorted(Comparator.comparing(UserSanction::getStartsAt).reversed())
                        .map(UserSanctionService::toUserDto)
                        .toList()
                : List.of();
        return new RestrictionStatusDto(
                active,
                r.blocked(),
                active && !r.blocked() ? r.lastEnd(now) : null,
                !r.blocks(RestrictedAction.SEND_MESSAGE, now),
                !r.blocks(RestrictedAction.CREATE_LISTING, now),
                !r.blocks(RestrictedAction.MAKE_OFFER, now),
                !r.blocks(RestrictedAction.CHECKOUT, now),
                sanctions);
    }

    /** Throwing variant for services that signal errors with exceptions. */
    public void require(Long userId, RestrictedAction action) {
        Result<Void> result = check(userId, action);
        if (result.isError()) {
            throw new BusinessException(errorFor(action));
        }
    }

    /** Drops the cached state; call after a sanction or reversal commits. */
    public void invalidate(Long userId) {
        try {
            redisTemplate.delete(RedisKeys.userRestriction(userId));
        } catch (DataAccessException e) {
            // Worst case the old unrestricted entry stays for UNRESTRICTED_TTL.
            log.error("Failed to invalidate restriction cache for user {}", userId, e);
        }
    }

    Restriction current(Long userId) {
        String key = RedisKeys.userRestriction(userId);
        try {
            String cached = redisTemplate.opsForValue().get(key);
            if (cached != null) {
                return decode(cached);
            }
        } catch (DataAccessException e) {
            log.warn("Restriction cache unavailable for user {}, reading PostgreSQL", userId);
            return load(userId);
        } catch (IllegalArgumentException e) {
            log.warn("Unreadable restriction cache entry for user {}, reading PostgreSQL", userId);
        }
        Restriction restriction = load(userId);
        store(key, restriction);
        return restriction;
    }

    private Restriction load(Long userId) {
        LocalDateTime now = LocalDateTime.now();
        boolean statusBlocked = userRepository.findRestrictionStateById(userId)
                .map(RestrictionState::getAccountStatus)
                .map(status -> status == AccountStatus.BLOCKED)
                .orElse(false);
        List<UserSanction> effective = sanctionRepository.findByUser_IdAndStatus(userId, SanctionStatus.ACTIVE)
                .stream().filter(s -> s.isEffective(now)).toList();
        boolean blocked = statusBlocked || effective.stream().anyMatch(UserSanction::isAccountBlock);
        Map<RestrictedAction, LocalDateTime> until = new EnumMap<>(RestrictedAction.class);
        for (RestrictedAction action : ACTIONS) {
            effective.stream()
                    .filter(s -> !s.isAccountBlock() && s.blocks(action))
                    .map(UserSanction::getEndsAt)
                    .filter(Objects::nonNull)
                    .max(Comparator.naturalOrder())
                    .ifPresent(end -> until.put(action, end));
        }
        return new Restriction(blocked, until);
    }

    private void store(String key, Restriction restriction) {
        LocalDateTime now = LocalDateTime.now();
        Duration ttl;
        String value;
        if (!restriction.active(now)) {
            ttl = UNRESTRICTED_TTL;
            value = UNRESTRICTED;
        } else {
            ttl = restriction.blocked() ? UNRESTRICTED_TTL : Duration.between(now, restriction.firstEnd(now));
            value = encode(restriction);
        }
        try {
            redisTemplate.opsForValue().set(key, value, ttl);
        } catch (DataAccessException e) {
            log.warn("Failed to cache restriction state under {}", key);
        }
    }

    /** {@code blocked|chatEnd|listingEnd|offerEnd|checkoutEnd}, ends as epoch millis, 0 = not blocked. */
    static String encode(Restriction r) {
        StringBuilder sb = new StringBuilder(r.blocked() ? "1" : "0");
        for (RestrictedAction action : ACTIONS) {
            LocalDateTime end = r.endOf(action);
            sb.append('|').append(end == null ? 0 : end.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli());
        }
        return sb.toString();
    }

    static Restriction decode(String value) {
        if (UNRESTRICTED.equals(value)) {
            return Restriction.NONE;
        }
        String[] parts = value.split("\\|");
        if (parts.length != ACTIONS.length + 1) {
            throw new IllegalArgumentException("bad restriction entry");
        }
        Map<RestrictedAction, LocalDateTime> until = new EnumMap<>(RestrictedAction.class);
        for (int i = 0; i < ACTIONS.length; i++) {
            long millis = Long.parseLong(parts[i + 1]);
            if (millis != 0) {
                until.put(ACTIONS[i], LocalDateTime.ofInstant(Instant.ofEpochMilli(millis), ZoneId.systemDefault()));
            }
        }
        return new Restriction("1".equals(parts[0]), until);
    }

    private static RestrictionErrorCodes errorFor(RestrictedAction action) {
        return switch (action) {
            case SEND_MESSAGE -> RestrictionErrorCodes.ACCOUNT_RESTRICTED_CHAT;
            case CREATE_LISTING -> RestrictionErrorCodes.ACCOUNT_RESTRICTED_LISTING;
            case MAKE_OFFER -> RestrictionErrorCodes.ACCOUNT_RESTRICTED_OFFER;
            case CHECKOUT -> RestrictionErrorCodes.ACCOUNT_RESTRICTED_CHECKOUT;
        };
    }
}
