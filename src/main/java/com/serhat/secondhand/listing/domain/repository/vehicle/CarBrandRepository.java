package com.serhat.secondhand.listing.domain.repository.vehicle;

import com.serhat.secondhand.listing.domain.entity.enums.vehicle.CarBrand;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CarBrandRepository extends JpaRepository<CarBrand, UUID> {

    // Not cached: these are JPA entities (lazy proxies, mutable seed rows). CatalogBundleService caches the output.
    List<CarBrand> findAll();
}

