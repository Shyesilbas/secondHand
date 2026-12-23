package com.serhat.secondhand.listing.domain.entity.enums.realestate;

import com.serhat.secondhand.listing.domain.entity.enums.common.SeedableLookup;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

/**
 * Reference entity for real estate ad types (FOR_SALE, FOR_RENT, DAILY_RENT, ROOMMATE).
 * Uses explicit UUID primary keys for stable, deterministic seeding across environments.
 */
@Entity
@Table(name = "real_estate_ad_types")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class RealEstateAdType implements SeedableLookup {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 120)
    private String name;

    @Column(nullable = false, length = 120)
    private String label;
}
