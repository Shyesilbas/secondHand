package com.serhat.secondhand.core.application;

import java.util.Map;

/**
 * One module's part of {@code GET /api/v1/enums/all}. Each module describes its own enums and settings;
 * {@link EnumCatalogService} only joins them.
 */
public interface EnumSection {

    /** Response field name to value. Runs on every request, so anything expensive must be cached by the module. */
    Map<String, Object> entries();
}
