package com.serhat.secondhand.core.seed;

import com.serhat.secondhand.core.result.Result;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Stream;

/**
 * Runs the {@link SeedTask}s named in {@code app.seed} (env {@code APP_SEED}) at startup; an empty value runs none.
 * Besides task keys it accepts {@code listing} (every {@link SeedGroup#LISTING_CATALOG} seed) and {@code all}
 * (every seed except {@link SeedGroup#EXPLICIT_ONLY}). A failed seed is rolled back and stops startup.
 */
@Component
@Slf4j
public class CatalogSeedStartupRunner implements ApplicationRunner {

    private static final String ALL = "all";
    private static final String LISTING = "listing";
    private static final String CATALOG_CACHE_PREFIX = "catalog:";

    private final Map<String, SeedTask> tasksByKey = new TreeMap<>();
    private final CacheManager cacheManager;
    private final PlatformTransactionManager transactionManager;
    private final List<String> requestedSeeds;

    public CatalogSeedStartupRunner(List<SeedTask> seedTasks, CacheManager cacheManager,
                                    PlatformTransactionManager transactionManager,
                                    @Value("${app.seed}") List<String> requestedSeeds) {
        for (SeedTask task : seedTasks) {
            if (tasksByKey.put(normalize(task.key()), task) != null) {
                throw new IllegalStateException("Two seed tasks share the key '" + task.key() + "'");
            }
        }
        this.cacheManager = cacheManager;
        this.transactionManager = transactionManager;
        this.requestedSeeds = requestedSeeds;
    }

    @Override
    public void run(ApplicationArguments args) {
        Set<String> keys = resolve(requestedSeeds);
        if (keys.isEmpty()) {
            log.info("No seeds requested; set --app.seed=<key[,key]|listing|all> to run some. Available: {}", tasksByKey.keySet());
            return;
        }
        try {
            keys.forEach(this::runSeed);
        } finally {
            evictCatalogCaches();
        }
    }

    /** Expands group names; seeds run group by group ({@link SeedGroup} order), then by key. */
    private Set<String> resolve(List<String> requested) {
        Set<String> keys = new LinkedHashSet<>();
        for (String raw : requested) {
            String name = normalize(raw);
            switch (name) {
                case "" -> { }
                case ALL -> keysOf(SeedGroup.LISTING_CATALOG, SeedGroup.PLATFORM).forEach(keys::add);
                case LISTING -> keysOf(SeedGroup.LISTING_CATALOG).forEach(keys::add);
                default -> {
                    if (!tasksByKey.containsKey(name)) {
                        throw new IllegalArgumentException("Unknown seed key '" + name + "'. Available seeds: "
                                + tasksByKey.keySet() + " and the groups " + List.of(LISTING, ALL));
                    }
                    keys.add(name);
                }
            }
        }
        return keys;
    }

    private Stream<String> keysOf(SeedGroup... groups) {
        Set<SeedGroup> wanted = Set.of(groups);
        return tasksByKey.entrySet().stream()
                .filter(e -> wanted.contains(e.getValue().group()))
                .sorted(Comparator.comparing(e -> e.getValue().group()))
                .map(Map.Entry::getKey);
    }

    private void runSeed(String key) {
        log.info("Running catalog seed: {}", key);
        long start = System.nanoTime();
        Result<Void> result;
        try {
            result = runInTransaction(tasksByKey.get(key));
        } catch (RuntimeException e) {
            throw new IllegalStateException("Catalog seed failed [" + key + "]: " + e.getMessage(), e);
        }
        if (result == null || result.isError()) {
            throw new IllegalStateException("Catalog seed failed [" + key + "]: "
                    + (result == null ? "no result" : result.getErrorCode() + ": " + result.getMessage()));
        }
        log.info("Catalog seed completed: {} ({} ms)", key, (System.nanoTime() - start) / 1_000_000);
    }

    /**
     * Every seed (upserts and pruning) commits or rolls back as one unit, so a failure never
     * leaves references half-moved. An error result rolls back too, not only an exception.
     */
    private Result<Void> runInTransaction(SeedTask task) {
        return new TransactionTemplate(transactionManager).execute(status -> {
            Result<Void> result = task.run();
            if (result == null || result.isError()) {
                status.setRollbackOnly();
            }
            return result;
        });
    }

    /** Also after a failed seed, because the seeds before it are already committed. */
    private void evictCatalogCaches() {
        cacheManager.getCacheNames().stream()
                .filter(name -> name.startsWith(CATALOG_CACHE_PREFIX))
                .map(cacheManager::getCache)
                .filter(Objects::nonNull)
                .forEach(Cache::clear);
    }

    private static String normalize(String value) {
        return value.trim().toLowerCase(Locale.ROOT);
    }
}
