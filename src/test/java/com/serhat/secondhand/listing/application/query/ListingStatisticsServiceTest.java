package com.serhat.secondhand.listing.application.query;

import com.serhat.secondhand.listing.domain.dto.response.listing.ListingStatisticsDto;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.listing.domain.repository.projection.ListingTypeCount;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ListingStatisticsServiceTest {

    @Test
    void getGlobalListingStatistics_mapsCountsByListingType() {
        ListingRepository listingRepository = mock(ListingRepository.class);
        when(listingRepository.getTotalListingCount()).thenReturn(10L);
        when(listingRepository.getListingCountByStatus(ListingStatus.ACTIVE)).thenReturn(7L);
        when(listingRepository.getActiveSellerCount(ListingStatus.ACTIVE)).thenReturn(4L);
        when(listingRepository.getActiveCityCount(ListingStatus.ACTIVE)).thenReturn(2L);
        when(listingRepository.getActiveCountsByType(ListingStatus.ACTIVE))
                .thenReturn(List.of(new ListingTypeCount(ListingType.BOOKS, 3L), new ListingTypeCount(ListingType.SPORTS, 4L)));

        ListingStatisticsDto stats = new ListingStatisticsService(listingRepository).getGlobalListingStatistics();

        assertThat(stats.getActiveListings()).isEqualTo(7L);
        assertThat(stats.getBooksCount()).isEqualTo(3L);
        assertThat(stats.getSportsCount()).isEqualTo(4L);
    }
}
