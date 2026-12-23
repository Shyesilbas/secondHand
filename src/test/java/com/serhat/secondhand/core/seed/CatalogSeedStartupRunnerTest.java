package com.serhat.secondhand.core.seed;

import com.serhat.secondhand.core.result.Result;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class CatalogSeedStartupRunnerTest {

    private final List<String> ran = new ArrayList<>();
    private final CacheManager cacheManager = mock(CacheManager.class);
    private final Cache catalogCache = mock(Cache.class);
    private final Cache otherCache = mock(Cache.class);
    private final PlatformTransactionManager transactionManager = mock(PlatformTransactionManager.class);

    @BeforeEach
    void setUp() {
        when(cacheManager.getCacheNames()).thenReturn(List.of("catalog:vehicle", "listing:userListings"));
        when(cacheManager.getCache("catalog:vehicle")).thenReturn(catalogCache);
        when(cacheManager.getCache("listing:userListings")).thenReturn(otherCache);
        when(transactionManager.getTransaction(any())).thenAnswer(inv -> new SimpleTransactionStatus());
    }

    @Test
    void all_runsListingCatalogThenPlatform_andNeverExplicitOnlySeeds() {
        runner("all").run(null);
        assertThat(ran).containsExactly("books", "vehicle", "agreements");
        verify(catalogCache).clear();
        verify(otherCache, never()).clear();
    }

    @Test
    void listing_runsOnlyListingCatalogSeeds() {
        runner(" Listing ").run(null);
        assertThat(ran).containsExactly("books", "vehicle");
    }

    @Test
    void namedSeeds_runOnceInTheGivenOrder() {
        runner("vehicle", "listings-clean", "VEHICLE").run(null);
        assertThat(ran).containsExactly("vehicle", "listings-clean");
    }

    @Test
    void nothingRequested_runsNothing() {
        runner("").run(null);
        assertThat(ran).isEmpty();
        verify(catalogCache, never()).clear();
    }

    @Test
    void unknownKey_failsBeforeAnySeedRuns() {
        assertThatThrownBy(() -> runner("vehicle", "cars").run(null)).hasMessageContaining("Unknown seed key 'cars'");
        assertThat(ran).isEmpty();
    }

    @Test
    void errorResult_rollsBack_stopsStartup_andStillEvictsCaches() {
        CatalogSeedStartupRunner runner = new CatalogSeedStartupRunner(List.of(
                task("books", SeedGroup.LISTING_CATALOG, Result::success),
                task("vehicle", SeedGroup.LISTING_CATALOG, () -> Result.error("bad file", "SEED_FAILED"))),
                cacheManager, transactionManager, List.of("all"));

        assertThatThrownBy(() -> runner.run(null)).hasMessageContaining("[vehicle]").hasMessageContaining("bad file");

        verify(transactionManager).commit(argThat(status -> !status.isRollbackOnly()));
        verify(transactionManager).commit(argThat(status -> status.isRollbackOnly()));
        verify(catalogCache).clear();
    }

    @Test
    void duplicateKeys_failAtStartup() {
        SeedTask task = task("books", SeedGroup.LISTING_CATALOG, Result::success);
        assertThatThrownBy(() -> new CatalogSeedStartupRunner(List.of(task, task), cacheManager, transactionManager, List.of()))
                .hasMessageContaining("share the key 'books'");
    }

    private CatalogSeedStartupRunner runner(String... requested) {
        return new CatalogSeedStartupRunner(List.of(
                task("listings-clean", SeedGroup.EXPLICIT_ONLY, Result::success),
                task("agreements", SeedGroup.PLATFORM, Result::success),
                task("vehicle", SeedGroup.LISTING_CATALOG, Result::success),
                task("books", SeedGroup.LISTING_CATALOG, Result::success)),
                cacheManager, transactionManager, List.of(requested));
    }

    private SeedTask task(String key, SeedGroup group, Supplier<Result<Void>> body) {
        return new SeedTask() {
            @Override
            public String key() {
                return key;
            }

            @Override
            public SeedGroup group() {
                return group;
            }

            @Override
            public Result<Void> run() {
                ran.add(key);
                return body.get();
            }
        };
    }
}
