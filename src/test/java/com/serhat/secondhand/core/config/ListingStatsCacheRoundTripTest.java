package com.serhat.secondhand.core.config;

import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.notification.application.NotificationService;
import com.serhat.secondhand.notification.template.NotificationTemplateCatalog;
import com.serhat.secondhand.order.repository.OrderItemRepository;
import com.serhat.secondhand.review.application.ReviewService;
import com.serhat.secondhand.review.dto.ReviewStatsDto;
import com.serhat.secondhand.review.mapper.ReviewMapper;
import com.serhat.secondhand.review.repository.ReviewRepository;
import com.serhat.secondhand.review.repository.projection.ListingReviewStatsProjection;
import com.serhat.secondhand.review.validator.ReviewValidator;
import com.serhat.secondhand.user.application.UserService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.redis.serializer.GenericJackson2JsonRedisSerializer;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Listing cards read review stats with {@code map.get(listingId)}. This map is cached in Redis,
 * so the lookup must still work after a trip through the cache serializer (a cache hit), not only on a miss.
 */
@ExtendWith(MockitoExtension.class)
class ListingStatsCacheRoundTripTest {

    private final GenericJackson2JsonRedisSerializer cacheSerializer =
            new GenericJackson2JsonRedisSerializer(new CacheConfig().buildCacheObjectMapper());

    @Mock private ReviewRepository reviewRepository;
    @Mock private OrderItemRepository orderItemRepository;
    @Mock private UserService userService;
    @Mock private ReviewMapper reviewMapper;
    @Mock private ListingRepository listingRepository;
    @Mock private ReviewValidator reviewValidator;
    @Mock private NotificationService notificationService;
    @Mock private NotificationTemplateCatalog notificationTemplateCatalog;
    @Mock private ApplicationEventPublisher eventPublisher;
    @InjectMocks private ReviewService reviewService;

    @SuppressWarnings("unchecked")
    private <K, V> Map<K, V> cacheHit(Map<K, V> value) {
        return (Map<K, V>) cacheSerializer.deserialize(cacheSerializer.serialize(value));
    }

    @Test
    void reviewStatsKeepUuidKeysAfterACacheHit() {
        UUID listingId = UUID.randomUUID();
        ListingReviewStatsProjection row = mock(ListingReviewStatsProjection.class);
        when(row.getListingId()).thenReturn(listingId);
        when(reviewRepository.getListingReviewStats(List.of(listingId))).thenReturn(List.of(row));
        ReviewStatsDto stats = new ReviewStatsDto(8L, 4.875, 7L, 1L, 0L, 0L, 0L, 0L);
        when(reviewMapper.mapToReviewStatsDto(row)).thenReturn(stats);

        Map<UUID, ReviewStatsDto> fromCache = cacheHit(reviewService.getListingReviewStatsDto(List.of(listingId)));

        assertThat(fromCache.get(listingId)).isNotNull();
        assertThat(fromCache.get(listingId).getTotalReviews()).isEqualTo(8L);
        assertThat(fromCache.get(listingId).getAverageRating()).isEqualTo(4.875);
    }
}
