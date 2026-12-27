package com.serhat.secondhand.listing.application.common;

import com.serhat.secondhand.cart.application.CartSocialMetricService;
import com.serhat.secondhand.favorite.domain.repository.FavoriteRepository;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingDto;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingSocialProofDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import com.serhat.secondhand.favorite.application.FavoriteStatsService;

/**
 * Aggregates and produces unified social proof metrics from Redis (views and in-cart count) and favorite count.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ListingSocialProofService {

    private final ListingViewService listingViewService;
    private final CartSocialMetricService cartSocialMetricService;
    private final FavoriteStatsService favoriteStatsService;
    private final FavoriteRepository favoriteRepository;

    /**
     * Computes the single unified social proof metrics for a given listing.
     * High performance: Views and Cart counts are resolved from Redis in O(1) time.
     */
    public ListingSocialProofDto getSocialProof(UUID listingId) {
        if (listingId == null) {
            return ListingSocialProofDto.builder()
                    .viewsLast24Hours(0)
                    .inCartCount(0)
                    .favoriteCount(0L)
                    .build();
        }

        int viewsLast24h = listingViewService.getActiveViewerCount(listingId);
        int inCartCount = cartSocialMetricService.getInCartCount(listingId);
        var favStats = favoriteStatsService.getFavoriteStats(listingId, null);
        long favoriteCount = (favStats != null && favStats.getFavoriteCount() != null) ? favStats.getFavoriteCount() : 0L;

        return ListingSocialProofDto.builder()
                .viewsLast24Hours(viewsLast24h)
                .inCartCount(inCartCount)
                .favoriteCount(favoriteCount)
                .build();
    }

    /**
     * Enriches a single ListingDto with its social proof metrics.
     * Reuses favoriteCount when favoriteStats was already populated earlier in the enrichment pipeline.
     */
    public void enrichWithSocialProof(ListingDto dto) {
        if (dto == null || dto.getId() == null) return;
        if (dto.getFavoriteStats() != null && dto.getFavoriteStats().getFavoriteCount() != null) {
            int viewsLast24h = listingViewService.getActiveViewerCount(dto.getId());
            int inCartCount = cartSocialMetricService.getInCartCount(dto.getId());
            dto.setSocialProof(ListingSocialProofDto.builder()
                    .viewsLast24Hours(viewsLast24h)
                    .inCartCount(inCartCount)
                    .favoriteCount(dto.getFavoriteStats().getFavoriteCount())
                    .build());
            return;
        }
        dto.setSocialProof(getSocialProof(dto.getId()));
    }

    /**
     * Batch enrichment for a list of ListingDtos (e.g. search/showcase results).
     */
    public void enrichWithSocialProof(Collection<ListingDto> dtos) {
        if (dtos == null || dtos.isEmpty()) return;

        List<UUID> listingIds = dtos.stream()
                .filter(Objects::nonNull)
                .map(ListingDto::getId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();

        if (listingIds.isEmpty()) return;

        Map<UUID, Integer> inCartCounts = cartSocialMetricService.getInCartCounts(listingIds);
        Map<UUID, Integer> activeViewerCounts = listingViewService.getActiveViewerCounts(listingIds);

        // Reuse already-enriched favoriteStats to avoid a duplicate PostgreSQL count query.
        List<UUID> missingFavoriteIds = dtos.stream()
                .filter(Objects::nonNull)
                .filter(dto -> dto.getId() != null)
                .filter(dto -> dto.getFavoriteStats() == null || dto.getFavoriteStats().getFavoriteCount() == null)
                .map(ListingDto::getId)
                .distinct()
                .toList();

        Map<UUID, Long> favoriteCounts = Collections.emptyMap();
        if (!missingFavoriteIds.isEmpty()) {
            try {
                var favResults = favoriteRepository.countByListingIds(missingFavoriteIds);
                if (favResults != null) {
                    favoriteCounts = favResults.stream()
                            .collect(Collectors.toMap(
                                    row -> row.listingId(),
                                    row -> row.count(),
                                    (existing, replacement) -> existing
                            ));
                }
            } catch (Exception e) {
                log.warn("Failed to batch fetch favorite counts: {}", e.getMessage());
            }
        }

        for (ListingDto dto : dtos) {
            if (dto == null || dto.getId() == null) continue;
            UUID id = dto.getId();
            int views = activeViewerCounts.getOrDefault(id, 0);
            int inCart = inCartCounts.getOrDefault(id, 0);
            long fav = (dto.getFavoriteStats() != null && dto.getFavoriteStats().getFavoriteCount() != null)
                    ? dto.getFavoriteStats().getFavoriteCount()
                    : favoriteCounts.getOrDefault(id, 0L);

            dto.setSocialProof(ListingSocialProofDto.builder()
                    .viewsLast24Hours(views)
                    .inCartCount(inCart)
                    .favoriteCount(fav)
                    .build());
        }
    }
}
