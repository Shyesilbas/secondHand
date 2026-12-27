package com.serhat.secondhand.listing.domain.repository.vehicle;

import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleVersion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface VehicleVersionRepository extends JpaRepository<VehicleVersion, UUID> {
}
