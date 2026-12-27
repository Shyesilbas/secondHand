package com.serhat.secondhand.dashboard.application.port;

import com.serhat.secondhand.favorite.domain.dto.FavoriteStatsDto;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingDto;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public interface FavoriteStatisticsPort {
    long countByListingSellerId(Long sellerId);
    Map<UUID, FavoriteStatsDto> getFavoriteStatsForListings(List<UUID> listingIds, Long userId);

    Long countByUserId(Long buyerId);

    /**
     * The buyer's active favorites that a campaign discounts right now, last added first,
     * with {@code campaignPrice} and {@code campaignName} filled.
     */
    List<ListingDto> findFavoritesOnCampaign(Long userId);
}

