package com.serhat.secondhand.listing.application.common;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Version token of one seller's cached My Listings pages ({@code listing:userListings}). The token is part of every
 * page key, so dropping it makes all pages of that seller unreachable at once and leaves other sellers' pages alone;
 * the old pages expire with their TTL. Every write that changes what a seller's pages show must evict the token,
 * with {@code @CacheEvict(cacheNames = SellerListingsCacheVersion.CACHE, key = "#sellerId")} or {@link #invalidate}.
 */
@Component
public class SellerListingsCacheVersion {

    public static final String CACHE = "listing:userListings:version";

    @Cacheable(cacheNames = CACHE, key = "#sellerId")
    public String current(Long sellerId) {
        return UUID.randomUUID().toString();
    }

    /** For callers that learn the seller only while they run; inside a transaction it takes effect on commit. */
    @CacheEvict(cacheNames = CACHE, key = "#sellerId")
    public void invalidate(Long sellerId) {
        // The annotation does the work.
    }
}
