package com.serhat.secondhand.listing.application.common;

import com.serhat.secondhand.core.dto.CachedPage;
import com.serhat.secondhand.listing.domain.dto.response.listing.ListingDto;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Component;

import java.util.function.Supplier;

/**
 * Cache boundary for a seller's My Listings pages ({@code listing:userListings}), separated from
 * {@link ListingQueryService} so cache lookups pass through the Spring proxy without self-injection.
 */
@Component
@Slf4j
public class SellerListingsPageCache {

    /** {@code version} is the seller's {@link SellerListingsCacheVersion}: a new one leaves the old pages unreachable. */
    @Cacheable(value = "listing:userListings", key = "'listings:' + #userId + ':' + #version + ':' + #page + ':' + #size")
    public CachedPage<ListingDto> getOrCompute(Long userId, String version, int page, int size,
                                               Supplier<CachedPage<ListingDto>> loader) {
        log.info("[CACHE MISS] listing:userListings:{} page={}", userId, page);
        return loader.get();
    }
}
