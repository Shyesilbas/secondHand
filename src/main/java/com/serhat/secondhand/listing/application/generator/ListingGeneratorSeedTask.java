package com.serhat.secondhand.listing.application.generator;

import jakarta.persistence.EntityManager;
import com.serhat.secondhand.core.seed.SeedJsonReader;
import com.serhat.secondhand.core.seed.SeedGroup;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.seed.SeedTask;
import com.serhat.secondhand.listing.domain.entity.Listing;
import com.serhat.secondhand.listing.domain.repository.listing.ListingRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Local-only seed ({@code --app.seed=listings-generate}): creates realistic, already published vehicle,
 * electronics, real estate, book and clothing listings for the real (non-catalog) users, using estimated prices from
 * {@code data/listing-generator/prices.json}. Listings go through the normal create flow (validation, catalog
 * snapshot, inventory) but skip the listing-fee payment and the new-listing event, so no follower gets a
 * notification or e-mail. Every generated id is recorded in {@code generated_listings} for
 * {@code listings-clean}.
 */
@Slf4j
@Component
@Profile("local")
@RequiredArgsConstructor
class ListingGeneratorSeedTask implements SeedTask {

    private static final String PRICES = "data/listing-generator/prices.json";
    private static final int SPREAD_DAYS = 120;

    private final JdbcTemplate jdbcTemplate;
    private final EntityManager entityManager;
    private final SeedJsonReader json;
    private final ListingGeneratorProperties properties;
    private final ListingRepository listingRepository;
    private final CacheManager cacheManager;
    private final VehicleListingGenerator vehicleGenerator;
    private final ElectronicListingGenerator electronicGenerator;
    private final RealEstateListingGenerator realEstateGenerator;
    private final BookListingGenerator bookGenerator;
    private final ClothingListingGenerator clothingGenerator;

    @Value("${app.platform.system-account-email}")
    private String systemAccountEmail;

    @Override
    public String key() {
        return "listings-generate";
    }

    @Override
    public SeedGroup group() {
        return SeedGroup.EXPLICIT_ONLY;
    }

    /**
     * Picks a candidate this seller has not been given yet in the batch, so one seller never gets the same
     * product twice. After a bounded number of tries (a seller can exhaust a small catalog) it accepts a repeat.
     */
    private static <T> T pickUnused(GeneratorRandom random, List<T> candidates, Long seller, Set<String> used) {
        T candidate = random.pick(candidates);
        for (int attempt = 0; attempt < 50 && used.contains(seller + "|" + candidate); attempt++) {
            candidate = random.pick(candidates);
        }
        used.add(seller + "|" + candidate);
        return candidate;
    }

    @Override
    public Result<Void> run() {
        List<Long> sellers = jdbcTemplate.queryForList("""
                SELECT id FROM users
                WHERE acc_status = 'ACTIVE' AND email NOT LIKE '%@example.test' AND email <> ? ORDER BY id
                """, Long.class, systemAccountEmail);
        if (sellers.isEmpty()) {
            return Result.error("No active real users to generate listings for", "GENERATOR_NO_SELLERS");
        }
        GeneratorPrices prices = loadPrices();
        GeneratorRandom random = new GeneratorRandom(properties.seed());
        GeneratorLocations locations = new GeneratorLocations(json);
        GeneratorPhotos photos = new GeneratorPhotos(json);
        String batch = "gen-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss"));

        var vehicles = properties.vehicles() > 0 ? vehicleGenerator.candidates(prices.vehicles()) : List.<VehicleListingGenerator.Candidate>of();
        var electronics = properties.electronics() > 0 ? electronicGenerator.candidates(prices.electronics()) : List.<ElectronicListingGenerator.Candidate>of();

        int n = 0;
        Set<String> used = new HashSet<>();
        for (int i = 0; i < properties.vehicles(); i++, n++) {
            Long seller = sellers.get(n % sellers.size());
            var candidate = pickUnused(random, vehicles, seller, used);
            UUID id = vehicleGenerator.create(candidate, seller, random, locations.pick(random),
                    photos.vehicle(candidate.price().generation()));
            finish(id, batch, random);
        }
        for (int i = 0; i < properties.electronics(); i++, n++) {
            Long seller = sellers.get(n % sellers.size());
            var candidate = pickUnused(random, electronics, seller, used);
            UUID id = electronicGenerator.create(candidate, seller, random, locations.pick(random),
                    photos.electronic(candidate.price()));
            finish(id, batch, random);
        }
        if (properties.realEstate() > 0) {
            var realEstatePrices = realEstateGenerator.loadPrices();
            var catalog = realEstateGenerator.catalog();
            var cityWeights = realEstateGenerator.cityWeights(realEstatePrices);
            for (int i = 0; i < properties.realEstate(); i++, n++) {
                UUID id = realEstateGenerator.create(realEstatePrices, catalog, sellers.get(n % sellers.size()), random,
                        locations.pick(random, cityWeights));
                finish(id, batch, random);
            }
        }
        if (properties.books() > 0) {
            var books = bookGenerator.candidates();
            var conditions = bookGenerator.conditions();
            for (int i = 0; i < properties.books(); i++, n++) {
                Long seller = sellers.get(n % sellers.size());
                UUID id = bookGenerator.create(pickUnused(random, books, seller, used), conditions, seller, random,
                        locations.pick(random));
                finish(id, batch, random);
            }
        }
        if (properties.clothing() > 0) {
            var catalog = clothingGenerator.catalog();
            for (int i = 0; i < properties.clothing(); i++, n++) {
                UUID id = clothingGenerator.create(catalog, sellers.get(n % sellers.size()), random, locations.pick(random));
                finish(id, batch, random);
            }
        }
        clearCache("listing:userListings");
        clearCache("user:profile");
        log.info("Listing generator batch {}: {} vehicle + {} electronics + {} real estate + {} book + {} clothing listings for {} sellers (prices {} {})",
                batch, properties.vehicles(), properties.electronics(), properties.realEstate(), properties.books(), properties.clothing(), sellers.size(), prices.source(), prices.priceDate());
        return Result.success();
    }

    /** Publishes without the fee payment or the follower event, records the id and backdates it. */
    private void finish(UUID id, String batch, GeneratorRandom random) {
        Listing listing = listingRepository.findById(id)
                .orElseThrow(() -> new IllegalStateException("Generated listing " + id + " not found after create"));
        listing.markFeeAsPaid();
        listing.publish();
        listingRepository.saveAndFlush(listing);
        LocalDateTime created = LocalDateTime.now()
                .minusMinutes(random.between(30, SPREAD_DAYS * 24 * 60));
        jdbcTemplate.update("UPDATE listings SET created_at = ?, updated_at = ? WHERE id = ?",
                Timestamp.valueOf(created), Timestamp.valueOf(created), id);
        jdbcTemplate.update("INSERT INTO generated_listings (listing_id, batch) VALUES (?, ?)", id, batch);
        // Otherwise every later flush in this transaction re-checks all listings created so far.
        entityManager.clear();
    }

    private GeneratorPrices loadPrices() {
        GeneratorPrices prices = json.read(PRICES, GeneratorPrices.class);
        prices.vehicles().forEach(p -> checkRange(p.priceTry(), p.brand() + " " + p.model() + " " + p.generation()));
        prices.electronics().forEach(p -> checkRange(p.priceTry(), p.type() + " " + p.brand() + " " + p.model()));
        return prices;
    }

    private static void checkRange(List<Long> range, String name) {
        if (range == null || range.size() != 2 || range.get(0) <= 0 || range.get(0) > range.get(1)) {
            throw new IllegalStateException(PRICES + ": invalid priceTry " + range + " for " + name);
        }
    }

    private void clearCache(String name) {
        Cache cache = cacheManager.getCache(name);
        if (cache != null) cache.clear();
    }
}
