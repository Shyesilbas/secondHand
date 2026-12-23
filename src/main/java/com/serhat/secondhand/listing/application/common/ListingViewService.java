package com.serhat.secondhand.listing.application.common;

import com.serhat.secondhand.core.redis.RedisKeys;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingViewStatsDto;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.entity.ListingView;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.listing.domain.repository.listing.ListingViewRepository;
import com.serhat.secondhand.listing.util.ListingBusinessConstants;
import com.serhat.secondhand.user.application.IUserService;
import com.serhat.secondhand.user.domain.entity.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class ListingViewService {

    private final ListingViewRepository listingViewRepository;
    private final ListingRepository listingRepository;
    private final IUserService userService;
    private final StringRedisTemplate redisTemplate;

    static final String RANGE_KEY = "#startDate.truncatedTo(T(java.time.temporal.ChronoUnit).MINUTES) + ':' + "
            + "#endDate.truncatedTo(T(java.time.temporal.ChronoUnit).MINUTES)";

    /**
     * Records one view per viewer, listing and {@link ListingBusinessConstants#VIEW_DUPLICATE_WINDOW_HOURS} window.
     * Anonymous viewers are identified by the server-side IP hash, never by the client-sent session id: a caller
     * that rotates session ids would otherwise write unlimited rows and inflate the active viewer count. The owner
     * and duplicate checks run before the listing and user are loaded.
     */
    @Async("viewTrackingExecutor")
    public void trackView(UUID listingId, Long userId, String sessionId, String ipAddress, String userAgent) {
        try {
            Optional<Long> sellerId = listingRepository.findSellerIdById(listingId);
            if (sellerId.isEmpty()) {
                log.debug("Skipping view tracking for unknown listing {}", listingId);
                return;
            }
            if (userId != null && userId.equals(sellerId.get())) {
                log.debug("Skipping view tracking for listing {} - user is the owner", listingId);
                return;
            }

            String ipHash = hashIpAddress(ipAddress);
            String dedupIdentifier = viewerIdentifier(userId, ipHash);
            if (dedupIdentifier == null) {
                log.debug("Skipping view tracking for listing {} - viewer cannot be identified", listingId);
                return;
            }

            // Active Viewer Presence tracking in Redis (24-hour sliding window)
            try {
                String presenceKey = RedisKeys.listingActiveViewers(listingId);
                redisTemplate.opsForZSet().add(presenceKey, dedupIdentifier, (double) System.currentTimeMillis());
                redisTemplate.expire(presenceKey, Duration.ofHours(26));
            } catch (Exception e) {
                log.warn("Failed to record active viewer presence in Redis for listing {}: {}", listingId, e.getMessage());
            }

            // Fast Redis-based deduplication (0ms DB SELECT overhead)
            String dedupKey = RedisKeys.listingViewDedup(dedupIdentifier, listingId);
            Duration dedupTtl = Duration.ofHours(ListingBusinessConstants.VIEW_DUPLICATE_WINDOW_HOURS);

            try {
                Boolean isNew = redisTemplate.opsForValue().setIfAbsent(dedupKey, "1", dedupTtl);
                if (Boolean.FALSE.equals(isNew)) {
                    log.debug("Skipping duplicate view for listing {} - already tracked in Redis dedup window", listingId);
                    return;
                }
            } catch (Exception e) {
                log.warn("Redis view deduplication check failed, falling back to direct tracking: {}", e.getMessage());
            }

            Listing listing = listingRepository.findById(listingId).orElse(null);
            if (listing == null) {
                return;
            }
            User user = userId != null ? userService.findById(userId).getData() : null;

            ListingView view = ListingView.builder()
                    .listing(listing)
                    .user(user)
                    .sessionId(sessionId != null && sessionId.length() > 255 ? sessionId.substring(0, 255) : sessionId)
                    .ipHash(ipHash)
                    .userAgent(truncateUserAgent(userAgent))
                    .category(listing.getListingType() != null ? listing.getListingType().name() : null)
                    .priceSnapshot(listing.getPrice())
                    .viewedAt(LocalDateTime.now())
                    .build();

            listingViewRepository.save(view);

        } catch (org.springframework.dao.DataAccessException e) {
            log.error("Database error tracking view for listing {}: {}", listingId, e.getMessage());
        } catch (Exception e) {
            log.error("Unexpected error tracking view for listing {}: {}", listingId, e.getMessage());
        }
    }

    @Transactional(readOnly = true)
    // Dates are part of the key (truncated to the minute so the "now" default still hits within a minute).
    @Cacheable(value = "listing:views:seller", key = "#sellerId + ':' + " + RANGE_KEY)
    public ListingViewStatsDto getAggregatedViewStatisticsForSeller(Long sellerId, LocalDateTime startDate, LocalDateTime endDate) {
        List<Object[]> stats = listingViewRepository.getAggregatedStats(sellerId, startDate, endDate);

        Object[] result = stats.get(0);
        long totalViews = result[0] != null ? (long) result[0] : 0L;
        long uniqueViews = result[1] != null ? (long) result[1] : 0L;

        return ListingViewStatsDto.builder()
                .totalViews(totalViews)
                .uniqueViews(uniqueViews)
                .periodDays((int) java.time.temporal.ChronoUnit.DAYS.between(startDate, endDate) + 1)
                .viewsByDate(new HashMap<>())
                .build();
    }

    static String viewerIdentifier(Long userId, String ipHash) {
        if (userId != null) return "u:" + userId;
        return (ipHash == null || ipHash.isEmpty()) ? null : "ip:" + ipHash;
    }

    private String hashIpAddress(String ipAddress) {
        if (ipAddress == null || ipAddress.isEmpty()) return "";
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(ipAddress.getBytes(StandardCharsets.UTF_8));
            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) hexString.append('0');
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (NoSuchAlgorithmException e) {
            return "";
        }
    }

    private String truncateUserAgent(String userAgent) {
        if (userAgent == null || userAgent.length() <= ListingBusinessConstants.MAX_USER_AGENT_LENGTH) {
            return userAgent;
        }
        return userAgent.substring(0, ListingBusinessConstants.MAX_USER_AGENT_LENGTH);
    }

    @Transactional(readOnly = true)
    // The requester is part of the key: the cache runs before the ownership check, so a key without it would hand
    // the owner's cached statistics to anyone. Only the owner ever produces an entry under their own id.
    @Cacheable(value = "listing:views:listing", key = "#listingId + ':' + #requesterId + ':' + " + RANGE_KEY)
    public ListingViewStatsDto getViewStatisticsForOwner(UUID listingId, Long requesterId,
                                                        LocalDateTime startDate, LocalDateTime endDate) {
        Long sellerId = listingRepository.findSellerIdById(listingId)
                .orElseThrow(() -> new com.serhat.secondhand.core.exception.BusinessException(
                        com.serhat.secondhand.listing.util.ListingErrorCodes.LISTING_NOT_FOUND));
        if (requesterId == null || !requesterId.equals(sellerId)) {
            throw new com.serhat.secondhand.core.exception.BusinessException(
                    com.serhat.secondhand.listing.util.ListingErrorCodes.NOT_LISTING_OWNER);
        }
        return getViewStatistics(listingId, startDate, endDate);
    }

    public ListingViewStatsDto getViewStatistics(UUID listingId, LocalDateTime startDate, LocalDateTime endDate) {
        if (!listingRepository.existsById(listingId)) {
            throw new com.serhat.secondhand.core.exception.BusinessException(
                com.serhat.secondhand.listing.util.ListingErrorCodes.LISTING_NOT_FOUND);
        }

        int periodDays = (int) java.time.temporal.ChronoUnit.DAYS.between(startDate, endDate) + 1;
        long totalViews = listingViewRepository.countByListingId(listingId);
        
        List<Object[]> stats = listingViewRepository.getViewStatisticsWithDailyBreakdown(listingId, startDate, endDate);
        
        long uniqueViews = 0;
        Map<LocalDate, Long> viewsByDate = new HashMap<>();
        
        if (!stats.isEmpty()) {
            for (Object[] row : stats) {
                Long uniqueCount = ((Number) row[1]).longValue();
                if (uniqueCount > uniqueViews) {
                    uniqueViews = uniqueCount;
                }
                LocalDate date = row[2] instanceof java.sql.Date ? ((java.sql.Date) row[2]).toLocalDate() : (LocalDate) row[2];
                Long dailyCount = ((Number) row[3]).longValue();
                viewsByDate.put(date, dailyCount);
            }
        }
        if (uniqueViews == 0 && totalViews > 0) {
            uniqueViews = totalViews;
        }

        return ListingViewStatsDto.builder()
                .totalViews(totalViews)
                .uniqueViews(uniqueViews)
                .periodDays(periodDays)
                .viewsByDate(viewsByDate)
                .build();
    }

    public int getActiveViewerCount(UUID listingId) {
        if (listingId == null) return 0;
        String presenceKey = RedisKeys.listingActiveViewers(listingId);
        long twentyFourHoursAgo = System.currentTimeMillis() - (24L * 60L * 60L * 1000L);
        try {
            Long count = redisTemplate.opsForZSet().count(presenceKey, (double) twentyFourHoursAgo, Double.POSITIVE_INFINITY);
            return count != null ? count.intValue() : 0;
        } catch (Exception e) {
            log.warn("Failed to get active viewer count from Redis for listing {}: {}", listingId, e.getMessage());
            return 0;
        }
    }

    /**
     * Batch returns active 24h viewer counts for multiple listings in a single pipelined Redis read.
     */
    public Map<UUID, Integer> getActiveViewerCounts(List<UUID> listingIds) {
        if (listingIds == null || listingIds.isEmpty()) return Collections.emptyMap();
        long twentyFourHoursAgo = System.currentTimeMillis() - (24L * 60L * 60L * 1000L);
        org.springframework.data.domain.Range<Double> scoreRange =
                org.springframework.data.domain.Range.closed((double) twentyFourHoursAgo, Double.POSITIVE_INFINITY);
        try {
            List<Object> results = redisTemplate.executePipelined(
                    (org.springframework.data.redis.core.RedisCallback<Object>) connection -> {
                        for (UUID id : listingIds) {
                            byte[] rawKey = RedisKeys.listingActiveViewers(id).getBytes(StandardCharsets.UTF_8);
                            connection.zSetCommands().zCount(rawKey, scoreRange);
                        }
                        return null;
                    });

            Map<UUID, Integer> map = new HashMap<>(listingIds.size());
            for (int i = 0; i < listingIds.size(); i++) {
                Object res = (i < results.size()) ? results.get(i) : null;
                int count = (res instanceof Number num) ? num.intValue() : 0;
                map.put(listingIds.get(i), count);
            }
            return map;
        } catch (Exception e) {
            log.warn("Failed to batch get active viewer counts from Redis: {}", e.getMessage());
            Map<UUID, Integer> fallback = new HashMap<>(listingIds.size());
            for (UUID id : listingIds) {
                fallback.put(id, 0);
            }
            return fallback;
        }
    }
}
