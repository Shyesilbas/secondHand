package com.serhat.secondhand.listing.application.common;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import static org.assertj.core.api.Assertions.assertThat;

class SellerListingsCacheVersionTest {

    private final AnnotationConfigApplicationContext context = new AnnotationConfigApplicationContext(Config.class);
    private final SellerListingsCacheVersion version = context.getBean(SellerListingsCacheVersion.class);

    @AfterEach
    void close() {
        context.close();
    }

    @Test
    void invalidate_renewsTheVersionOfThatSellerOnly() {
        String first = version.current(1L);
        String other = version.current(2L);
        assertThat(version.current(1L)).isEqualTo(first);

        version.invalidate(1L);

        assertThat(version.current(1L)).isNotEqualTo(first);
        assertThat(version.current(2L)).isEqualTo(other);
    }

    @Configuration
    @EnableCaching(proxyTargetClass = true)
    static class Config {
        @Bean
        CacheManager cacheManager() {
            return new ConcurrentMapCacheManager();
        }

        @Bean
        SellerListingsCacheVersion sellerListingsCacheVersion() {
            return new SellerListingsCacheVersion();
        }
    }
}
