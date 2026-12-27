package com.serhat.secondhand.listing.application.catalog;

import java.util.Map;

/** One category's part of {@code GET /api/v1/enums/all}; keys are the response's field names. */
interface CatalogSection {

    /**
     * Sections read from the catalog tables. Cached by {@link CatalogBundleService}, so values must be plain
     * lists, maps, strings and numbers.
     */
    Map<String, Object> rows();

    /** Sections that come from enums or bundled files; read on every request. */
    default Map<String, Object> options() {
        return Map.of();
    }
}
