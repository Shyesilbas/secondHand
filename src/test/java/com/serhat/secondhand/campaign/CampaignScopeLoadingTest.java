package com.serhat.secondhand.campaign;

import com.serhat.secondhand.campaign.application.CampaignService;
import com.serhat.secondhand.campaign.entity.Campaign;
import com.serhat.secondhand.campaign.mapper.CampaignMapper;
import com.serhat.secondhand.campaign.repository.CampaignRepository;
import com.serhat.secondhand.campaign.validator.CampaignValidator;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.user.application.UserService;
import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Checkout loads campaigns inside its write transaction. Assigning new collections to those managed entities made
 * Hibernate delete and insert every scope row again, on a plain read.
 */
class CampaignScopeLoadingTest {

    private final CampaignRepository repository = mock(CampaignRepository.class);
    private final CampaignService service = new CampaignService(
            repository, mock(UserService.class), mock(CampaignValidator.class), new CampaignMapper());

    @Test
    void loadingCampaignsKeepsTheManagedCollections() {
        Set<ListingType> types = new HashSet<>(Set.of(ListingType.BOOKS));
        Set<UUID> listingIds = new HashSet<>(Set.of(UUID.randomUUID()));
        Campaign campaign = Campaign.builder().id(UUID.randomUUID()).eligibleTypes(types).eligibleListingIds(listingIds).build();
        when(repository.findAllActiveBySellerIds(List.of(7L))).thenReturn(List.of(campaign));

        List<Campaign> loaded = service.loadActiveCampaignsForSellers(List.of(7L));

        assertThat(loaded).containsExactly(campaign);
        assertThat(campaign.getEligibleTypes()).isSameAs(types);
        assertThat(campaign.getEligibleListingIds()).isSameAs(listingIds);
        verify(repository).fetchEligibleTypes(List.of(campaign));
        verify(repository).fetchEligibleListingIds(List.of(campaign));
    }
}
