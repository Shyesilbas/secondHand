package com.serhat.secondhand.listing.application.catalog;

import com.serhat.secondhand.core.util.EnumOptions;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.BodyType;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.Doors;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.Drivetrain;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.FuelType;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.GearType;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.SeatCount;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleType;
import com.serhat.secondhand.listing.domain.repository.vehicle.CarBrandRepository;
import com.serhat.secondhand.listing.domain.repository.vehicle.VehicleGenerationRepository;
import com.serhat.secondhand.listing.domain.repository.vehicle.VehicleModelRepository;
import com.serhat.secondhand.listing.domain.repository.vehicle.VehicleTrimRepository;
import com.serhat.secondhand.listing.domain.repository.vehicle.VehicleTypeRepository;
import com.serhat.secondhand.listing.domain.repository.vehicle.VehicleVersionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/** Vehicle brands, models and versions, and the fixed vehicle enums. */
@Component
@Order(1)
@RequiredArgsConstructor
class VehicleCatalogSection implements CatalogSection {

    private final CarBrandRepository carBrandRepository;
    private final VehicleTypeRepository vehicleTypeRepository;
    private final VehicleModelRepository vehicleModelRepository;
    private final VehicleGenerationRepository vehicleGenerationRepository;
    private final VehicleVersionRepository vehicleVersionRepository;
    private final VehicleTrimRepository vehicleTrimRepository;

    @Override
    public Map<String, Object> rows() {
        Map<String, Object> rows = new LinkedHashMap<>();
        rows.put("carBrands", buildCarBrands());
        rows.put("vehicleTypes", buildVehicleTypes());
        rows.put("vehicleModels", buildVehicleModels());
        rows.put("vehicleGenerations", buildVehicleGenerations());
        rows.put("vehicleVersions", buildVehicleVersions());
        rows.put("vehicleTrims", buildVehicleTrims());
        return rows;
    }

    @Override
    public Map<String, Object> options() {
        Map<String, Object> options = new LinkedHashMap<>();
        options.put("fuelTypes", EnumOptions.of(FuelType.values(), FuelType::getLabel));
        options.put("doors", EnumOptions.of(Doors.values(), Doors::getLabel));
        options.put("gearTypes", EnumOptions.of(GearType.values(), GearType::getLabel));
        options.put("seatCounts", EnumOptions.of(SeatCount.values(), SeatCount::getLabel));
        options.put("drivetrains", EnumOptions.of(Drivetrain.values(), Drivetrain::getLabel));
        options.put("bodyTypes", EnumOptions.of(BodyType.values(), BodyType::getLabel));
        return options;
    }

    private List<Map<String, Object>> buildCarBrands() {
        return CatalogRows.simple(carBrandRepository.findAll(),
                b -> b.getId(), b -> b.getName(), b -> b.getLabel());
    }

    private List<Map<String, Object>> buildVehicleTypes() {
        List<Map<String, Object>> raw = vehicleTypeRepository.findAll().stream()
                .sorted(Comparator.comparingInt(VehicleType::getSortOrder)
                        .thenComparing(t -> Optional.ofNullable(t.getLabel()).orElse(""), String.CASE_INSENSITIVE_ORDER))
                .map(type -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", type.getId());
                    map.put("name", type.getName());
                    map.put("label", Optional.ofNullable(type.getLabel()).filter(l -> !l.isBlank()).orElse(type.getName()));
                    // Form rules of the type: allowed body types and REQUIRED/OPTIONAL/HIDDEN per spec field.
                    map.put("bodyTypes", CatalogRows.plainList(type.getBodyTypes()));
                    map.put("fieldRules", CatalogRows.plainMap(type.getFieldRules()));
                    return map;
                })
                .collect(Collectors.toCollection(ArrayList::new));
        return CatalogRows.uniqueByName(raw);
    }

    private List<Map<String, Object>> buildVehicleModels() {
        List<Map<String, Object>> raw = vehicleModelRepository.findAll().stream()
                .sorted(Comparator.comparing(m -> Optional.ofNullable(m.getName()).orElse(""), String.CASE_INSENSITIVE_ORDER))
                .map(model -> {
                    Map<String, Object> modelMap = new LinkedHashMap<>();
                    modelMap.put("id", model.getId());
                    modelMap.put("name", model.getName());
                    modelMap.put("brandId", model.getBrand() != null ? model.getBrand().getId() : null);
                    modelMap.put("typeId", model.getType() != null ? model.getType().getId() : null);
                    modelMap.put("supportedBodyTypes", CatalogRows.plainList(model.getSupportedBodyTypes()));
                    return modelMap;
                })
                .collect(Collectors.toCollection(ArrayList::new));
        return CatalogRows.uniqueBy(raw, item -> {
            String name = CatalogRows.nameKey(item);
            return name.isBlank() ? "" : item.get("brandId") + ":" + item.get("typeId") + ":" + name;
        });
    }

    private List<Map<String, Object>> buildVehicleGenerations() {
        List<Map<String, Object>> raw = vehicleGenerationRepository.findAll().stream()
                .sorted(Comparator.comparing(g -> Optional.ofNullable(g.getName()).orElse(""), String.CASE_INSENSITIVE_ORDER))
                .map(gen -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", gen.getId());
                    map.put("name", gen.getName());
                    map.put("modelId", gen.getModel() != null ? gen.getModel().getId() : null);
                    map.put("startYear", gen.getStartYear());
                    map.put("endYear", gen.getEndYear());
                    map.put("bodyType", gen.getBodyType() != null ? gen.getBodyType().name() : null);
                    map.put("doors", gen.getDoors() != null ? gen.getDoors().name() : null);
                    map.put("seatCount", gen.getSeatCount() != null ? gen.getSeatCount().name() : null);
                    return map;
                })
                .collect(Collectors.toCollection(ArrayList::new));
        return CatalogRows.uniqueBy(raw, item -> {
            String name = CatalogRows.nameKey(item);
            return name.isBlank() ? "" : item.get("modelId") + ":" + name;
        });
    }

    private List<Map<String, Object>> buildVehicleVersions() {
        List<Map<String, Object>> raw = vehicleVersionRepository.findAll().stream()
                .sorted(Comparator.comparing(v -> Optional.ofNullable(v.getName()).orElse(""), String.CASE_INSENSITIVE_ORDER))
                .map(version -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", version.getId());
                    map.put("name", version.getName());
                    map.put("generationId", version.getGeneration() != null ? version.getGeneration().getId() : null);
                    map.put("fuelType", version.getFuelType() != null ? version.getFuelType().name() : null);
                    map.put("horsePower", version.getHorsePower());
                    map.put("engineCapacity", version.getEngineCapacity());
                    map.put("torqueNm", version.getTorqueNm());
                    map.put("gearbox", version.getGearbox() != null ? version.getGearbox().name() : null);
                    map.put("gearCount", version.getGearCount());
                    map.put("drivetrain", version.getDrivetrain() != null ? version.getDrivetrain().name() : null);
                    map.put("startYear", version.getStartYear());
                    map.put("endYear", version.getEndYear());
                    map.put("source", version.getSource());
                    return map;
                })
                .collect(Collectors.toCollection(ArrayList::new));
        return CatalogRows.uniqueBy(raw, item -> {
            String name = CatalogRows.nameKey(item);
            return name.isBlank() ? "" : item.get("generationId") + ":" + name + ":" + item.get("fuelType");
        });
    }

    private List<Map<String, Object>> buildVehicleTrims() {
        List<Map<String, Object>> raw = vehicleTrimRepository.findAll().stream()
                .sorted(Comparator.comparing(t -> Optional.ofNullable(t.getName()).orElse(""), String.CASE_INSENSITIVE_ORDER))
                .map(trim -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", trim.getId());
                    map.put("name", trim.getName());
                    map.put("generationId", trim.getGeneration() != null ? trim.getGeneration().getId() : null);
                    return map;
                })
                .collect(Collectors.toCollection(ArrayList::new));
        return CatalogRows.uniqueBy(raw, item -> {
            String name = CatalogRows.nameKey(item);
            return name.isBlank() ? "" : item.get("generationId") + ":" + name;
        });
    }
}
