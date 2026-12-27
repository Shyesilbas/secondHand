package com.serhat.secondhand.inventory;

import static org.assertj.core.api.Assertions.entry;
import static org.assertj.core.api.Assertions.assertThat;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.entity.SportsListing;
import java.util.Map;
import java.util.List;
import java.util.Arrays;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.inventory.application.InventoryService;
import com.serhat.secondhand.inventory.domain.entity.Inventory;
import com.serhat.secondhand.inventory.domain.repository.InventoryRepository;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import org.junit.jupiter.api.Test;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class InventoryServiceReserveTest {

    private final InventoryRepository repository = mock(InventoryRepository.class);
    private final InventoryService service = new InventoryService(repository, mock(ListingRepository.class));
    private final UUID listingId = UUID.randomUUID();

    private void stock(Integer available) {
        when(repository.findByListingId(listingId))
                .thenReturn(Optional.of(Inventory.builder().listingId(listingId).availableQuantity(available).build()));
    }

    @Test
    void reserve_usesConditionalUpdateInsteadOfReadModifyWrite() {
        stock(3);
        when(repository.deductIfAvailable(listingId, 2)).thenReturn(1);

        service.reserveQuantity(listingId, 2);

        verify(repository).deductIfAvailable(listingId, 2);
        verify(repository, never()).save(any());
    }

    @Test
    void reserve_whenConditionalUpdateMatchesNoRow_isInsufficientStock() {
        stock(1);
        when(repository.deductIfAvailable(listingId, 2)).thenReturn(0);

        assertThatThrownBy(() -> service.reserveQuantity(listingId, 2))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo("INVENTORY_INSUFFICIENT_STOCK");
    }

    @Test
    void reserve_nonPositiveQuantity_isRejected() {
        assertThatThrownBy(() -> service.reserveQuantity(listingId, 0))
                .extracting("errorCode").isEqualTo("INVENTORY_INVALID_QUANTITY");
        verifyNoInteractions(repository);
    }

    /** The list version must answer exactly like the single one, with one query. */
    @Test
    void availableQuantities_matchTheSingleReadForEveryCase() {
        SportsListing stocked = listing(ListingStatus.ACTIVE);
        SportsListing activeWithoutRow = listing(ListingStatus.ACTIVE);
        SportsListing soldWithoutRow = listing(ListingStatus.SOLD);
        SportsListing untracked = listing(ListingStatus.ACTIVE);
        when(repository.findByListingIdIn(any())).thenReturn(List.of(
                Inventory.builder().listingId(stocked.getId()).availableQuantity(4).build(),
                Inventory.builder().listingId(untracked.getId()).availableQuantity(null).build()));

        Map<UUID, Integer> quantities = service.getAvailableQuantities(
                Arrays.asList(stocked, activeWithoutRow, null, soldWithoutRow, untracked));

        assertThat(quantities).containsOnly(entry(stocked.getId(), 4), entry(activeWithoutRow.getId(), 1),
                entry(soldWithoutRow.getId(), 0), entry(untracked.getId(), 1));
        verify(repository, times(1)).findByListingIdIn(any());
        verifyNoMoreInteractions(repository);
    }

    @Test
    void availableQuantities_ofNothing_doesNotQuery() {
        assertThat(service.getAvailableQuantities(List.of())).isEmpty();
        verifyNoInteractions(repository);
    }

    private static SportsListing listing(ListingStatus status) {
        return SportsListing.builder().id(UUID.randomUUID()).status(status).build();
    }
}
