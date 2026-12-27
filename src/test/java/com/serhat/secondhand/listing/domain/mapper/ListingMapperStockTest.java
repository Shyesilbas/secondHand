package com.serhat.secondhand.listing.domain.mapper;

import com.serhat.secondhand.inventory.application.InventoryService;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingDto;
import com.serhat.secondhand.listing.domain.entity.BooksListing;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.entity.SportsListing;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

/** A list of listings reads its stock once; one read per listing made a page of 40 cost 40 extra queries. */
class ListingMapperStockTest {

    private final InventoryService inventoryService = mock(InventoryService.class);
    private final ListingMapper mapper = new ListingMapperImpl();

    ListingMapperStockTest() {
        ReflectionTestUtils.setField(mapper, "inventoryService", inventoryService);
    }

    @Test
    void aList_readsTheStockOnceAndKeepsTheOrder() {
        Listing bike = SportsListing.builder().id(UUID.randomUUID()).listingType(ListingType.SPORTS).build();
        Listing novel = BooksListing.builder().id(UUID.randomUUID()).listingType(ListingType.BOOKS).build();
        Listing broken = SportsListing.builder().id(UUID.randomUUID()).build();
        broken.setListingType(null);
        List<Listing> listings = List.of(bike, broken, novel);
        when(inventoryService.getAvailableQuantities(listings)).thenReturn(Map.of(bike.getId(), 3, novel.getId(), 8, broken.getId(), 1));

        List<ListingDto> dtos = mapper.toDynamicDtos(listings);

        assertThat(dtos).hasSize(3);
        assertThat(dtos.get(0).getId()).isEqualTo(bike.getId());
        assertThat(dtos.get(0).getQuantity()).isEqualTo(3);
        assertThat(dtos.get(1)).isNull();
        assertThat(dtos.get(2).getQuantity()).isEqualTo(8);
        verify(inventoryService, times(1)).getAvailableQuantities(any());
        verifyNoMoreInteractions(inventoryService);
    }

    @Test
    void aSingleListing_stillCarriesItsStock() {
        Listing bike = SportsListing.builder().id(UUID.randomUUID()).listingType(ListingType.SPORTS).build();
        when(inventoryService.getAvailableQuantities(List.of(bike))).thenReturn(Map.of(bike.getId(), 3));

        assertThat(mapper.toDynamicDto(bike).getQuantity()).isEqualTo(3);
        assertThat(mapper.toDynamicDto(null)).isNull();
    }
}
