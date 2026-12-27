package com.serhat.secondhand.listing.application.catalog;

import com.serhat.secondhand.core.util.EnumOptions;
import com.serhat.secondhand.listing.application.realestate.RealEstateSpecCatalogService;
import com.serhat.secondhand.listing.domain.entity.enums.realestate.BuildingCondition;
import com.serhat.secondhand.listing.domain.entity.enums.realestate.RealEstateType;
import com.serhat.secondhand.listing.domain.repository.realestate.HeatingTypeRepository;
import com.serhat.secondhand.listing.domain.repository.realestate.ListingOwnerTypeRepository;
import com.serhat.secondhand.listing.domain.repository.realestate.RealEstateAdTypeRepository;
import com.serhat.secondhand.listing.domain.repository.realestate.RealEstateTypeRepository;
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

/** Real estate types and lookups, and the options read from {@code data/realestate/specs.json}. */
@Component
@Order(3)
@RequiredArgsConstructor
class RealEstateCatalogSection implements CatalogSection {

    private final RealEstateTypeRepository realEstateTypeRepository;
    private final RealEstateAdTypeRepository realEstateAdTypeRepository;
    private final HeatingTypeRepository heatingTypeRepository;
    private final ListingOwnerTypeRepository listingOwnerTypeRepository;
    private final RealEstateSpecCatalogService realEstateSpecCatalogService;

    @Override
    public Map<String, Object> rows() {
        Map<String, Object> rows = new LinkedHashMap<>();
        rows.put("realEstateTypes", buildRealEstateTypes());
        rows.put("realEstateAdTypes", buildRealEstateAdTypes());
        rows.put("heatingTypes", buildHeatingTypes());
        rows.put("ownerTypes", buildOwnerTypes());
        return rows;
    }

    @Override
    public Map<String, Object> options() {
        Map<String, Object> options = new LinkedHashMap<>();
        options.put("roomConfigs", specOptions(realEstateSpecCatalogService.getRoomConfigs()));
        options.put("zoningStatuses", specOptions(realEstateSpecCatalogService.getZoningStatuses()));
        options.put("floors", specOptions(realEstateSpecCatalogService.getFloors()));
        options.put("infrastructureStatuses", specOptions(realEstateSpecCatalogService.getInfrastructureStatuses()));
        options.put("buildingConditions", EnumOptions.of(BuildingCondition.values(), BuildingCondition::getLabel));
        return options;
    }

    private List<Map<String, Object>> buildRealEstateTypes() {
        List<Map<String, Object>> raw = realEstateTypeRepository.findAll().stream()
                .sorted(Comparator.comparingInt(RealEstateType::getSortOrder)
                        .thenComparing(t -> Optional.ofNullable(t.getLabel()).orElse(""), String.CASE_INSENSITIVE_ORDER))
                .map(type -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", type.getId());
                    map.put("name", type.getName());
                    map.put("label", Optional.ofNullable(type.getLabel()).filter(l -> !l.isBlank()).orElse(type.getName()));
                    map.put("category", type.getCategory().name());
                    map.put("sortOrder", type.getSortOrder());
                    map.put("fieldRules", CatalogRows.plainMap(type.getFieldRules()));
                    return map;
                })
                .collect(Collectors.toCollection(ArrayList::new));
        return CatalogRows.uniqueByName(raw);
    }

    private List<Map<String, Object>> buildRealEstateAdTypes() {
        return CatalogRows.simple(realEstateAdTypeRepository.findAll(),
                t -> t.getId(), t -> t.getName(), t -> t.getLabel());
    }

    private List<Map<String, Object>> buildHeatingTypes() {
        return CatalogRows.simple(heatingTypeRepository.findAll(),
                t -> t.getId(), t -> t.getName(), t -> t.getLabel());
    }

    private List<Map<String, Object>> buildOwnerTypes() {
        return CatalogRows.simple(listingOwnerTypeRepository.findAll(),
                t -> t.getId(), t -> t.getName(), t -> t.getLabel());
    }

    private static List<Map<String, Object>> specOptions(List<RealEstateSpecCatalogService.SpecDto> specs) {
        return specs.stream()
                .map(spec -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("value", spec.getKey());
                    map.put("label", spec.getLabel());
                    map.put("rooms", spec.getRooms());
                    map.put("number", spec.getNumber());
                    return map;
                })
                .collect(Collectors.toCollection(ArrayList::new));
    }
}
