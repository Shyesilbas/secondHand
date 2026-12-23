package com.serhat.secondhand.core.seed;

/** Decides which group request ({@code listing}, {@code all}) runs a seed. Declaration order is the run order. */
public enum SeedGroup {
    /** Listing reference data; runs through {@code listing} and {@code all}. */
    LISTING_CATALOG,
    /** Other reference data; runs through {@code all}. */
    PLATFORM,
    /** Writes non-catalog data (generated listings); runs only when named by its own key. */
    EXPLICIT_ONLY
}
