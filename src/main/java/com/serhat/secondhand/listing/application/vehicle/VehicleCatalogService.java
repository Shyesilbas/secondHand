package com.serhat.secondhand.listing.application.vehicle;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.listing.application.attribute.ListingAttributeCatalogService;
import com.serhat.secondhand.listing.domain.dto.response.attribute.AttributeDefinitionDto;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.*;
import com.serhat.secondhand.listing.domain.repository.vehicle.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/** Attribute definitions of the vehicle types; the catalog lists themselves come from {@code /api/v1/enums/all}. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class VehicleCatalogService {

    private final VehicleTypeRepository typeRepository;
    private final ListingAttributeCatalogService attributeCatalogService;

    /** Attribute definitions of a vehicle type (scope = the type's name, e.g. CAR). */
    public Result<List<AttributeDefinitionDto>> attributes(UUID typeId) {
        return typeRepository.findById(typeId)
                .<Result<List<AttributeDefinitionDto>>>map(type -> Result.success(
                        attributeCatalogService.getDefinitions(ListingType.VEHICLE, type.getName())))
                .orElseGet(() -> Result.error("Vehicle type not found", "VEHICLE_TYPE_NOT_FOUND"));
    }
}
