package com.serhat.secondhand.dashboard;

import java.util.Map;
import java.util.HashMap;
import com.serhat.secondhand.campaign.application.CampaignService;
import com.serhat.secondhand.campaign.entity.Campaign;
import com.serhat.secondhand.campaign.entity.CampaignDiscountKind;
import com.serhat.secondhand.dashboard.application.adapter.FavoriteStatisticsAdapter;
import com.serhat.secondhand.favorite.application.FavoriteStatsService;
import com.serhat.secondhand.favorite.domain.repository.FavoriteRepository;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingDto;
import com.serhat.secondhand.listing.domain.dto.response.sports.SportsListingDto;
import com.serhat.secondhand.listing.domain.entity.SportsListing;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.listing.domain.mapper.ListingMapper;
import com.serhat.secondhand.listing.util.ListingCampaignPricingUtil;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FavoriteStatisticsAdapterTest {

    @Mock private FavoriteRepository favoriteRepository;
    @Mock private FavoriteStatsService favoriteStatsService;
    @Mock private ListingMapper listingMapper;
    @Mock private CampaignService campaignService;

    @Test
    void favoritesWithoutACampaignAreLeftOut() {
        SportsListing discounted = favorite(1L);
        SportsListing fullPrice = favorite(2L);
        when(favoriteRepository.findFavoritedListings(5L, ListingStatus.ACTIVE)).thenReturn(List.of(fullPrice, discounted));
        when(campaignService.loadActiveCampaignsForSellers(List.of(2L, 1L))).thenReturn(List.of(Campaign.builder()
                .id(UUID.randomUUID()).name("Kis indirimi").active(true).seller(User.builder().id(1L).build())
                .discountKind(CampaignDiscountKind.PERCENT).value(new BigDecimal("15"))
                .eligibleTypes(new HashSet<>(Set.of(ListingType.SPORTS))).eligibleListingIds(new HashSet<>()).build()));
        when(listingMapper.toDynamicDtos(List.of(fullPrice, discounted))).thenReturn(List.of(dtos.get(fullPrice), dtos.get(discounted)));
        FavoriteStatisticsAdapter adapter = new FavoriteStatisticsAdapter(favoriteRepository, favoriteStatsService,
                listingMapper, new ListingCampaignPricingUtil(campaignService));

        List<ListingDto> onCampaign = adapter.findFavoritesOnCampaign(5L);

        assertThat(onCampaign).singleElement().satisfies(listing -> {
            assertThat(listing.getId()).isEqualTo(discounted.getId());
            assertThat(listing.getCampaignPrice()).isEqualByComparingTo("255.00");
            assertThat(listing.getCampaignName()).isEqualTo("Kis indirimi");
        });
    }

    private final Map<SportsListing, ListingDto> dtos = new HashMap<>();

    private SportsListing favorite(Long sellerId) {
        SportsListing listing = SportsListing.builder().id(UUID.randomUUID()).build();
        SportsListingDto dto = new SportsListingDto();
        dto.setId(listing.getId());
        dto.setSellerId(sellerId);
        dto.setType(ListingType.SPORTS);
        dto.setPrice(new BigDecimal("300.00"));
        dtos.put(listing, dto);
        return listing;
    }
}
