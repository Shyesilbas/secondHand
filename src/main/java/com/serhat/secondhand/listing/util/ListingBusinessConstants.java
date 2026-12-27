package com.serhat.secondhand.listing.util;

import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Collections;
import java.util.EnumSet;
import java.util.Set;

public final class ListingBusinessConstants {

    private ListingBusinessConstants() {
    }

    /** Most listings one batch status request may change, and the cap on "select all my listings". */
    public static final int MAX_BATCH_STATUS_SIZE = 500;

    /** Rolling window for duplicate view detection (listing views). */
    public static final int VIEW_DUPLICATE_WINDOW_HOURS = 1;

    public static final int MAX_USER_AGENT_LENGTH = 500;

    /** Days lookback for seller view statistics on listing detail. */
    public static final int DEFAULT_VIEW_STATS_WINDOW_DAYS = 7;

    /** Page size when loading a preview of reviews on a listing DTO. */
    public static final int REVIEWS_PAGE_SIZE = 10;

    /** Zero-based index for the first page of reviews. */
    public static final int DEFAULT_PAGE_INDEX = 0;

    /** Property name used when sorting listings by creation time (newest first). */
    public static final String LISTING_SORT_PROPERTY_CREATED_AT = "createdAt";

    /** Secondary tie-breaker property name used for deterministic pagination order. */
    public static final String LISTING_SORT_PROPERTY_ID = "id";

    /** Minimum search token length. Tokens under 3 chars cannot use the pg_trgm index but still filter the rows matched by longer tokens. */
    public static final int MIN_GLOBAL_SEARCH_TOKEN_LENGTH = 2;

    /** Default page size for global listing search when caller provides an invalid size. */
    public static final int DEFAULT_GLOBAL_SEARCH_PAGE_SIZE = 8;

    /** Maximum page size allowed for global listing search to prevent DoS queries. */
    public static final int MAX_GLOBAL_SEARCH_PAGE_SIZE = 50;

    /** Maximum character length evaluated from a global search query. */
    public static final int MAX_GLOBAL_SEARCH_QUERY_LENGTH = 200;

    /** Maximum number of tokenized search terms applied to a single global search query. */
    public static final int MAX_GLOBAL_SEARCH_TOKENS = 8;

    /**
     * Listing types that do not load inline reviews on the listing DTO
     * (handled elsewhere or not applicable).
     */
    public static final Set<ListingType> LISTING_TYPES_EXCLUDED_FROM_INLINE_REVIEWS =
            Collections.unmodifiableSet(EnumSet.copyOf(ListingType.creationFeeTypes()));

    /** Minimum allowed quantity when updating listing stock. */
    public static final int MIN_LISTING_QUANTITY = 1;

    /** Divisor when converting a percentage tax rate to a fraction of 100. */
    public static final BigDecimal PERCENT_DIVISOR = BigDecimal.valueOf(100);

    /** Decimal scale for fee + tax amount calculations. */
    public static final int FEE_TAX_CALCULATION_SCALE = 2;

    public static final RoundingMode FEE_TAX_ROUNDING_MODE = RoundingMode.HALF_UP;

    /** Maximum number of listing IDs accepted in a single bulk lookup request. */
    public static final int MAX_BULK_LISTING_IDS = 100;

    /** Floor for non-negative listing price validation. */
    public static final BigDecimal MIN_NON_NEGATIVE_PRICE = BigDecimal.ZERO;

    /** Ranked listing IDs kept in the best-seller cache; larger than the page so blocked or stale entries can drop out. */
    public static final int BEST_SELLER_POOL_SIZE = 48;

    /** Default and maximum number of listings returned by the public best-seller feed. */
    public static final int DEFAULT_BEST_SELLER_LIMIT = 10;
    public static final int MAX_BEST_SELLER_LIMIT = 24;
}
