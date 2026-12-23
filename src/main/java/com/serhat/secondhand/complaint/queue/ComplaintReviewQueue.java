package com.serhat.secondhand.complaint.queue;

import com.serhat.secondhand.core.redis.RedisKeys;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;

/**
 * Delayed review queue: a Redis sorted set of complaint ids scored by the epoch second at which
 * each becomes eligible for review. PostgreSQL stays the source of truth
 * ({@link ComplaintQueueRecovery} rebuilds this set from {@code PENDING} rows).
 */
@Component
@RequiredArgsConstructor
public class ComplaintReviewQueue {

    private final StringRedisTemplate redisTemplate;

    /** Adds or moves the complaint to {@code eligibleAt}. */
    public void schedule(String complaintId, LocalDateTime eligibleAt) {
        redisTemplate.opsForZSet().add(RedisKeys.COMPLAINT_QUEUE, complaintId, score(eligibleAt));
    }

    /** Adds the complaint only if it is not queued yet, so an existing retry delay is kept. */
    public boolean scheduleIfAbsent(String complaintId, LocalDateTime eligibleAt) {
        Boolean added = redisTemplate.opsForZSet().addIfAbsent(RedisKeys.COMPLAINT_QUEUE, complaintId, score(eligibleAt));
        return Boolean.TRUE.equals(added);
    }

    /** Oldest complaints whose eligibility time is at or before {@code now}, at most {@code limit}. */
    public List<String> due(LocalDateTime now, int limit) {
        Set<String> ids = redisTemplate.opsForZSet().rangeByScore(RedisKeys.COMPLAINT_QUEUE, 0, score(now), 0, limit);
        return ids == null ? List.of() : List.copyOf(ids);
    }

    public void remove(String complaintId) {
        redisTemplate.opsForZSet().remove(RedisKeys.COMPLAINT_QUEUE, complaintId);
    }

    public void scheduleAppeal(String complaintId, LocalDateTime eligibleAt) {
        redisTemplate.opsForZSet().add(RedisKeys.COMPLAINT_APPEAL_QUEUE, complaintId, score(eligibleAt));
    }

    public boolean scheduleAppealIfAbsent(String complaintId, LocalDateTime eligibleAt) {
        Boolean added = redisTemplate.opsForZSet().addIfAbsent(RedisKeys.COMPLAINT_APPEAL_QUEUE, complaintId, score(eligibleAt));
        return Boolean.TRUE.equals(added);
    }

    public List<String> dueAppeals(LocalDateTime now, int limit) {
        Set<String> ids = redisTemplate.opsForZSet().rangeByScore(RedisKeys.COMPLAINT_APPEAL_QUEUE, 0, score(now), 0, limit);
        return ids == null ? List.of() : List.copyOf(ids);
    }

    public void removeAppeal(String complaintId) {
        redisTemplate.opsForZSet().remove(RedisKeys.COMPLAINT_APPEAL_QUEUE, complaintId);
    }

    static double score(LocalDateTime time) {
        return time.atZone(ZoneId.systemDefault()).toEpochSecond();
    }
}
