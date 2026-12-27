package com.serhat.secondhand.listing.application.query;

import com.serhat.secondhand.listing.domain.dto.response.listing.ListingStatisticsDto;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class ListingStatisticsService {

    private final ListingRepository listingRepository;

    /**
     * Public home-page counters: five count queries (two COUNT DISTINCT) per call, so the result is cached for the
     * short tier (CacheConfig) instead of running on every anonymous request.
     */
    @Cacheable(value = "listing:globalStats", key = "'global'")
    public ListingStatisticsDto getGlobalListingStatistics() {
        long totalListings = listingRepository.getTotalListingCount();
        long activeListings = listingRepository.getListingCountByStatus(ListingStatus.ACTIVE);
        long activeSellerCount = listingRepository.getActiveSellerCount(ListingStatus.ACTIVE);
        long activeCityCount = listingRepository.getActiveCityCount(ListingStatus.ACTIVE);

        long vehicleCount = 0, electronicsCount = 0, realEstateCount = 0, clothingCount = 0, booksCount = 0, sportsCount = 0;
        // No try/catch: a failed query must fail the request, not be cached as zero counts.
        for (var row : listingRepository.getActiveCountsByType(ListingStatus.ACTIVE)) {
            if (row.listingType() == null) continue;
            long count = row.count();
            switch (row.listingType()) {
                case VEHICLE -> vehicleCount = count;
                case ELECTRONICS -> electronicsCount = count;
                case REAL_ESTATE -> realEstateCount = count;
                case CLOTHING -> clothingCount = count;
                case BOOKS -> booksCount = count;
                case SPORTS -> sportsCount = count;
                default -> log.debug("Ignoring listing type {} in global statistics", row.listingType());
            }
        }

        return ListingStatisticsDto.builder()
                .totalListings(totalListings)
                .activeListings(activeListings)
                .activeSellerCount(activeSellerCount)
                .activeCityCount(activeCityCount)
                .vehicleCount(vehicleCount)
                .electronicsCount(electronicsCount)
                .realEstateCount(realEstateCount)
                .clothingCount(clothingCount)
                .booksCount(booksCount)
                .sportsCount(sportsCount)
                .build();
    }
}
