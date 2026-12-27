package com.serhat.secondhand.favorite.application;

import com.serhat.secondhand.favorite.domain.dto.FavoriteStatsDto;
import com.serhat.secondhand.favorite.domain.repository.FavoriteRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class FavoriteStatsService {
    
    private final FavoriteRepository favoriteRepository;
    
    public FavoriteStatsDto getFavoriteStats(UUID listingId, Long userId) {
        long favoriteCount = favoriteRepository.countByListingId(listingId);
        boolean isFavorited = userId != null && favoriteRepository.existsByUserIdAndListingId(userId, listingId);

        return FavoriteStatsDto.builder()
            .listingId(listingId)
            .favoriteCount(favoriteCount)
            .isFavorited(isFavorited)
            .build();
    }

    // Not cached: a cached batch cannot be cleared by listing, so every favorite click emptied the cache of all users
    // with a scan over Redis, while the two queries below are index lookups of about 2 ms together.
    public Map<UUID, FavoriteStatsDto> getFavoriteStatsForListings(List<UUID> listingIds, Long userId) {
        if (listingIds == null || listingIds.isEmpty()) {
            return Map.of();
        }

        List<UUID> uniqueListingIds = listingIds.stream()
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (uniqueListingIds.isEmpty()) {
            return Map.of();
        }

        var countResults = favoriteRepository.countByListingIds(uniqueListingIds);
        Map<UUID, Long> favoriteCounts = new HashMap<>();
        if (countResults != null) {
            for (var result : countResults) {
                if (result != null && result.listingId() != null) {
                    favoriteCounts.put(result.listingId(), result.count());
                }
            }
        }

        Set<UUID> userFavoriteSet = new HashSet<>();
        if (userId != null) {
            try {
                List<UUID> userFavs = favoriteRepository.findListingIdsByUserIdAndListingIdIn(userId, uniqueListingIds);
                if (userFavs != null) {
                    userFavoriteSet.addAll(userFavs);
                }
            } catch (Exception e) {
                log.warn("Failed to fetch user favorites: {}", e.getMessage());
            }
        }

        Map<UUID, FavoriteStatsDto> stats = new HashMap<>();
        for (UUID listingId : uniqueListingIds) {
            stats.put(listingId, FavoriteStatsDto.builder()
                    .listingId(listingId)
                    .favoriteCount(favoriteCounts.getOrDefault(listingId, 0L))
                    .isFavorited(userFavoriteSet.contains(listingId))
                    .build());
        }
        return stats;
    }
}
