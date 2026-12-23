package com.serhat.secondhand.listing.domain.entity.enums.realestate;

import com.serhat.secondhand.listing.domain.entity.enums.common.SeedableLookup;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import com.serhat.secondhand.listing.domain.entity.enums.common.SpecFieldRule;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Reference entity for real estate property types (e.g. APARTMENT, VILLA, LAND).
 * Uses explicit UUID primary keys (no @GeneratedValue) so that seed data can
 * assign deterministic IDs that remain stable across deployments and environments.
 */
@Entity
@Table(name = "real_estate_types")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class RealEstateType implements SeedableLookup {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 120)
    private String name;

    @Column(nullable = false, length = 120)
    private String label;

    /** Residential, land, commercial or other; scopes the type's attribute definitions. */
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private RealEstateCategory category = RealEstateCategory.OTHER;

    /** Order of the type picker. */
    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    /** Listing field name -> rule (data/realestate/realestate.json); see {@link SpecFieldRule}. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "field_rules", nullable = false, columnDefinition = "jsonb")
    private Map<String, SpecFieldRule> fieldRules = new LinkedHashMap<>();
}
