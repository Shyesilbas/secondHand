package com.serhat.secondhand.listing.domain.entity.enums.electronic;

import com.serhat.secondhand.listing.domain.entity.enums.common.SeedableLookup;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;


@Entity
@Table(name = "electronic_brands")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ElectronicBrand implements SeedableLookup {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 100)
    private String name;

    @Column(nullable = false, length = 100)
    private String label;
}
