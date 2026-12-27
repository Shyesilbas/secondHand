package com.serhat.secondhand.listing.application.common;

import org.junit.jupiter.api.Test;
import org.springframework.cache.annotation.AnnotationCacheOperationSource;
import org.springframework.cache.interceptor.CacheEvictOperation;
import org.springframework.cache.interceptor.CacheOperation;

import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.Collection;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Status, quantity and price changes must clear the cached My Listings pages; otherwise the seller keeps
 * seeing the old status (for example INACTIVE after a batch reactivate) until the cache entry expires.
 */
class ListingCommandServiceCacheEvictionTest {

    private final AnnotationCacheOperationSource source = new AnnotationCacheOperationSource();

    @Test
    void everyEvictingMutationClearsTheUserListingsCache() {
        List<Method> evicting = java.util.Arrays.stream(ListingCommandService.class.getDeclaredMethods())
                .filter(method -> Modifier.isPublic(method.getModifiers()))
                .filter(method -> operations(method).stream().anyMatch(CacheEvictOperation.class::isInstance))
                .toList();

        assertThat(evicting).extracting(Method::getName)
                .contains("publish", "reactivate", "deactivate", "markAsSold", "updateBatchStatus", "deleteListing",
                        "reactivateAllInactive", "deactivateAllActive", "relist", "updateSingleQuantity",
                        "updateBatchQuantity", "updateSinglePrice", "updateBatchPrice");
        for (Method method : evicting) {
            assertThat(operations(method))
                    .as(method.getName())
                    .anySatisfy(op -> {
                        assertThat(op.getCacheNames()).containsExactly(SellerListingsCacheVersion.CACHE);
                        // One seller's change must not throw away the cached pages of everybody else.
                        assertThat(((CacheEvictOperation) op).isCacheWide()).isFalse();
                        assertThat(op.getKey()).isEqualTo("#userId");
                    });
            assertThat(method.getParameters()).as(method.getName()).anySatisfy(p -> assertThat(p.getName()).isEqualTo("userId"));
        }
    }

    private Collection<CacheOperation> operations(Method method) {
        Collection<CacheOperation> ops = source.getCacheOperations(method, ListingCommandService.class);
        return ops == null ? List.of() : ops;
    }
}
