package com.serhat.secondhand.listing.domain.repository.vehicle;

import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleGeneration;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface VehicleGenerationRepository extends JpaRepository<VehicleGeneration, UUID> {
}
