package com.serhat.secondhand.listing.domain.entity.enums.clothing;

import com.serhat.secondhand.listing.domain.entity.enums.common.SeedableLookup;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;


@Entity
@Table(name = "clothing_brands")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ClothingBrand implements SeedableLookup {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 120)
    private String name;

    @Column(nullable = false, length = 120)
    private String label;

    /** Price segment; drives the generated listing prices. */
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private BrandSegment segment;
}
