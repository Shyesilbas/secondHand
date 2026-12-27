package com.serhat.secondhand.listing.application.catalog;

import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Reads every category's catalog tables once and caches the result; seeding clears the cache. */
@Service
@RequiredArgsConstructor
public class CatalogBundleService {

    public static final String CACHE_NAME = "catalog:enums";

    private final List<CatalogSection> sections;

    /** Read in one transaction and cached in Redis under {@code v4:catalog:enums:dbBundle}. */
    @Transactional(readOnly = true)
    @Cacheable(value = CACHE_NAME, key = "'dbBundle'")
    public Map<String, Object> getBundle() {
        Map<String, Object> bundle = new LinkedHashMap<>();
        sections.forEach(section -> bundle.putAll(section.rows()));
        return bundle;
    }
}
