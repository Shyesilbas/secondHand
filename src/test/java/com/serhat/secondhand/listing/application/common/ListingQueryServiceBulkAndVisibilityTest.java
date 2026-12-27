package com.serhat.secondhand.listing.application.common;

import com.serhat.secondhand.core.dto.CachedPage;
import java.util.Collection;
import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingDto;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingSelectionItem;
import com.serhat.secondhand.listing.domain.dto.response.vehicle.VehicleListingDto;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.listing.domain.mapper.ListingMapper;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import com.serhat.secondhand.listing.util.ListingBusinessConstants;
import com.serhat.secondhand.listing.util.ListingErrorCodes;
import com.serhat.secondhand.review.application.ReviewService;
import com.serhat.secondhand.user.application.UserBlockService;
import com.serhat.secondhand.user.domain.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.PageImpl;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ListingQueryServiceBulkAndVisibilityTest {

    @Mock
    private ListingRepository listingRepository;
    @Mock
    private ListingMapper listingMapper;
    @Mock
    private ListingEnrichmentService enrichmentService;
    @Mock
    private ListingViewService listingViewService;
    @Mock
    private ReviewService reviewService;
    @Mock
    private SellerListingsPageCache sellerListingsPageCache;
    @Mock
    private UserBlockService userBlockService;

    @Mock
    private SellerListingsCacheVersion sellerListingsCacheVersion;

    private ListingQueryService service;

    @BeforeEach
    void setUp() {
        service = new ListingQueryService(
                listingRepository,
                listingMapper,
                enrichmentService,
                listingViewService,
                reviewService,
                sellerListingsPageCache,
                new ListingVisibilityPolicy(userBlockService),
                sellerListingsCacheVersion);
        lenient().when(enrichmentService.enrich(anyList(), any())).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(listingMapper.toDynamicDtos(any())).thenAnswer(inv -> inv.<Collection<Listing>>getArgument(0).stream()
                .map(listingMapper::toDynamicDto).toList());
        lenient().when(reviewService.getReviewsForListing(any(), any())).thenReturn(Result.success(Page.empty()));
    }

    /** The version is part of the page key: a new one makes every cached page of that seller unreachable. */
    @Test
    void unfilteredMyListings_readTheCacheUnderTheSellersCurrentVersion() {
        when(sellerListingsCacheVersion.current(10L)).thenReturn("v-1");
        when(sellerListingsPageCache.getOrCompute(eq(10L), eq("v-1"), eq(0), eq(20), any()))
                .thenReturn(CachedPage.from(new PageImpl<>(List.<ListingDto>of(), PageRequest.of(0, 20), 0)));

        service.getMyListings(10L, 0, 20, null, null, null);

        verify(sellerListingsPageCache).getOrCompute(eq(10L), eq("v-1"), eq(0), eq(20), any());
    }

    @Test
    void findByIdsRejectsRequestsExceedingMaxBulkLimit() {
        List<UUID> oversized = new ArrayList<>();
        for (int i = 0; i <= ListingBusinessConstants.MAX_BULK_LISTING_IDS; i++) {
            oversized.add(UUID.randomUUID());
        }

        assertThatThrownBy(() -> service.findByIds(oversized, 10L))
                .isInstanceOf(BusinessException.class)
                .hasMessage(ListingErrorCodes.BULK_LISTING_LIMIT_EXCEEDED.getMessage());

        verifyNoInteractions(listingRepository);
    }

    @Test
    void findByIdsHidesDraftInactiveDeletedAndBlockedListingsFromNonOwners() {
        Long viewerId = 99L;
        Listing active = listing(1L, ListingStatus.ACTIVE);
        Listing sold = listing(2L, ListingStatus.SOLD);
        Listing draft = listing(3L, ListingStatus.DRAFT);
        Listing inactive = listing(4L, ListingStatus.INACTIVE);
        Listing deleted = listing(6L, ListingStatus.DELETED);
        Listing blockedActive = listing(7L, ListingStatus.ACTIVE);

        when(userBlockService.isBlockedEitherWay(viewerId, 1L)).thenReturn(false);
        when(userBlockService.isBlockedEitherWay(viewerId, 2L)).thenReturn(false);
        when(userBlockService.isBlockedEitherWay(viewerId, 7L)).thenReturn(true);

        List<UUID> requested = List.of(
                active.getId(), sold.getId(), draft.getId(), inactive.getId(),
                deleted.getId(), blockedActive.getId(), active.getId());

        when(listingRepository.findAllByIdIn(anyList())).thenReturn(List.of(
                active, sold, draft, inactive, deleted, blockedActive));
        stubDynamicDto(active);
        stubDynamicDto(sold);

        List<ListingDto> result = service.findByIds(requested, viewerId);

        assertThat(result).extracting(ListingDto::getId)
                .containsExactlyInAnyOrder(active.getId(), sold.getId());
        verify(listingRepository).findAllByIdIn(List.of(
                active.getId(), sold.getId(), draft.getId(), inactive.getId(),
                deleted.getId(), blockedActive.getId()));
    }

    @Test
    void findByIdsAllowsOwnerToReadOwnDraftAndInactiveListingsExceptDeleted() {
        Long ownerId = 42L;
        Listing ownDraft = listing(ownerId, ListingStatus.DRAFT);
        Listing ownInactive = listing(ownerId, ListingStatus.INACTIVE);
        Listing ownDeleted = listing(ownerId, ListingStatus.DELETED);
        Listing otherDraft = listing(100L, ListingStatus.DRAFT);

        when(listingRepository.findAllByIdIn(anyList()))
                .thenReturn(List.of(ownDraft, ownInactive, ownDeleted, otherDraft));
        stubDynamicDto(ownDraft);
        stubDynamicDto(ownInactive);

        List<ListingDto> result = service.findByIds(
                List.of(ownDraft.getId(), ownInactive.getId(), ownDeleted.getId(), otherDraft.getId()),
                ownerId);

        assertThat(result).extracting(ListingDto::getId)
                .containsExactlyInAnyOrder(ownDraft.getId(), ownInactive.getId());
    }

    @Test
    void findByIdAsDtoHidesDraftFromAnonymousAndOtherUsersButAllowsOwner() {
        Listing draft = listing(15L, ListingStatus.DRAFT);
        when(listingRepository.findByIdWithSeller(draft.getId())).thenReturn(Optional.of(draft));
        stubDynamicDto(draft);

        assertThat(service.findByIdAsDto(draft.getId(), null, null)).isEmpty();
        assertThat(service.findByIdAsDto(draft.getId(), 88L, 88L)).isEmpty();
        assertThat(service.findByIdAsDto(draft.getId(), 15L, 15L)).isPresent();
    }

    @Test
    void findByIdAsDtoRunsEnrichmentAndOwnerStatsOnTheCallingThread() {
        // Work handed to another thread needs a second pooled connection while the caller's
        // transaction still holds the first; under load that exhausted the Hikari pool.
        Listing active = listing(15L, ListingStatus.ACTIVE);
        when(listingRepository.findByIdWithSeller(active.getId())).thenReturn(Optional.of(active));
        stubDynamicDto(active);
        Thread caller = Thread.currentThread();
        List<Thread> workers = new ArrayList<>();
        doAnswer(inv -> { workers.add(Thread.currentThread()); return null; })
                .when(enrichmentService).enrichInPlace(any(), any());
        when(listingViewService.getViewStatistics(eq(active.getId()), any(), any())).thenAnswer(inv -> {
            workers.add(Thread.currentThread());
            return null;
        });

        assertThat(service.findByIdAsDto(active.getId(), 15L, 15L)).isPresent();

        assertThat(workers).hasSize(2).containsOnly(caller);
    }

    @Test
    void findByListingNoAsDtoHidesInactiveFromNonOwner() {
        Listing inactive = listing(15L, ListingStatus.INACTIVE);
        inactive.setListingNo("ABC12345");
        when(listingRepository.findByListingNoWithSeller("ABC12345")).thenReturn(Optional.of(inactive));
        stubDynamicDto(inactive);

        assertThat(service.findByListingNoAsDto("ABC12345", 88L, 88L)).isEmpty();
        assertThat(service.findByListingNoAsDto("ABC12345", 15L, 15L)).isPresent();
    }

    @Test
    void myListingSelectionReturnsIdsAndStatusesWithinTheCap() {
        List<ListingSelectionItem> items = List.of(
                new ListingSelectionItem(UUID.randomUUID(), ListingStatus.ACTIVE),
                new ListingSelectionItem(UUID.randomUUID(), ListingStatus.INACTIVE));
        when(listingRepository.findSelectionBySellerIdAndFilters(eq(7L), eq(null), eq(null), eq("shirt"), any()))
                .thenReturn(items);

        Result<List<ListingSelectionItem>> result = service.getMyListingSelection(7L, null, null, "  shirt ");

        assertThat(result.isError()).isFalse();
        assertThat(result.getData()).isEqualTo(items);
    }

    @Test
    void myListingSelectionFailsInsteadOfTruncatingAboveTheCap() {
        List<ListingSelectionItem> overCap = new ArrayList<>();
        for (int i = 0; i <= ListingBusinessConstants.MAX_BATCH_STATUS_SIZE; i++) {
            overCap.add(new ListingSelectionItem(UUID.randomUUID(), ListingStatus.ACTIVE));
        }
        when(listingRepository.findSelectionBySellerIdAndFilters(eq(7L), eq(null), eq(null), eq(null), any()))
                .thenReturn(overCap);

        Result<List<ListingSelectionItem>> result = service.getMyListingSelection(7L, null, null, null);

        assertThat(result.isError()).isTrue();
        assertThat(result.getErrorCode()).isEqualTo(ListingErrorCodes.BULK_LISTING_LIMIT_EXCEEDED.getCode());
    }

    private Listing listing(Long sellerId, ListingStatus status) {
        User seller = new User();
        seller.setId(sellerId);
        return Listing.builder()
                .id(UUID.randomUUID())
                .seller(seller)
                .status(status)
                .listingType(ListingType.VEHICLE)
                .build();
    }

    private void stubDynamicDto(Listing listing) {
        ListingDto dto = new VehicleListingDto();
        dto.setId(listing.getId());
        dto.setSellerId(listing.getSeller().getId());
        dto.setType(listing.getListingType());
        lenient().when(listingMapper.toDynamicDto(eq(listing))).thenReturn(dto);
    }
}
