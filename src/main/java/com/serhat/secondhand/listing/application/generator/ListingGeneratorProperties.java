package com.serhat.secondhand.listing.application.generator;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Batch size per vertical and the random seed of the {@code listings-generate} dev seed ({@code app.listing-generator}
 * in application-local.yml). 0 skips a vertical.
 */
@ConfigurationProperties(prefix = "app.listing-generator")
record ListingGeneratorProperties(int vehicles, int electronics, int realEstate, int books, int clothing, long seed) {
}
