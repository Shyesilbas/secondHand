package com.serhat.secondhand.dashboard.application.adapter;

import com.serhat.secondhand.dashboard.application.port.FavoriteStatisticsPort;
import com.serhat.secondhand.favorite.application.FavoriteStatsService;
import com.serhat.secondhand.favorite.domain.dto.FavoriteStatsDto;
import com.serhat.secondhand.favorite.domain.repository.FavoriteRepository;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingDto;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.mapper.ListingMapper;
import com.serhat.secondhand.listing.util.ListingCampaignPricingUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class FavoriteStatisticsAdapter implements FavoriteStatisticsPort {
    private final FavoriteRepository favoriteRepository;
    private final FavoriteStatsService favoriteStatsService;
    private final ListingMapper listingMapper;
    private final ListingCampaignPricingUtil campaignPricingUtil;

    @Override
    public long countByListingSellerId(Long sellerId) {
        return favoriteRepository.countByListingSellerId(sellerId);
    }

    @Override
    public Map<UUID, FavoriteStatsDto> getFavoriteStatsForListings(List<UUID> listingIds, Long userId) {
        return favoriteStatsService.getFavoriteStatsForListings(listingIds, userId);
    }

    @Override
    public Long countByUserId(Long buyerId) {
        return favoriteRepository.countByUserId(buyerId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ListingDto> findFavoritesOnCampaign(Long userId) {
        List<ListingDto> favorites = listingMapper.toDynamicDtos(
                favoriteRepository.findFavoritedListings(userId, ListingStatus.ACTIVE));
        return campaignPricingUtil.enrichWithCampaignPricing(favorites).stream()
                .filter(listing -> listing.getCampaignId() != null)
                .toList();
    }
}
