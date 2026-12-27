package com.serhat.secondhand.listing.application.catalog;

import com.serhat.secondhand.core.util.EnumOptions;
import com.serhat.secondhand.listing.application.attribute.ListingAttributeCatalogService;
import com.serhat.secondhand.listing.application.size.SizeSystemCatalog;
import com.serhat.secondhand.listing.domain.dto.response.attribute.AttributeDefinitionDto;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.listing.domain.entity.enums.clothing.ClothingAudience;
import com.serhat.secondhand.listing.domain.entity.enums.clothing.ClothingCondition;
import com.serhat.secondhand.listing.domain.entity.enums.clothing.ClothingFit;
import com.serhat.secondhand.listing.domain.entity.enums.clothing.ClothingPattern;
import com.serhat.secondhand.listing.domain.entity.enums.clothing.ClothingType;
import com.serhat.secondhand.listing.domain.entity.enums.clothing.FabricType;
import com.serhat.secondhand.listing.domain.repository.clothing.ClothingBrandRepository;
import com.serhat.secondhand.listing.domain.repository.clothing.ClothingTypeRepository;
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

/** Clothing brands, types and size systems, and the fixed clothing enums. */
@Component
@Order(4)
@RequiredArgsConstructor
class ClothingCatalogSection implements CatalogSection {

    private final ClothingBrandRepository clothingBrandRepository;
    private final ClothingTypeRepository clothingTypeRepository;
    private final ListingAttributeCatalogService listingAttributeCatalogService;
    private final SizeSystemCatalog sizeSystemCatalog;

    @Override
    public Map<String, Object> rows() {
        Map<String, Object> rows = new LinkedHashMap<>();
        rows.put("clothingBrands", buildClothingBrands());
        rows.put("clothingTypes", buildClothingTypes());
        rows.put("sizeSystems", buildSizeSystems());
        return rows;
    }

    @Override
    public Map<String, Object> options() {
        Map<String, Object> options = new LinkedHashMap<>();
        options.put("clothingConditions", EnumOptions.of(ClothingCondition.values(), ClothingCondition::getLabel));
        options.put("clothingAudiences", EnumOptions.of(ClothingAudience.values(), ClothingAudience::getLabel));
        options.put("clothingFits", EnumOptions.of(ClothingFit.values(), ClothingFit::getLabel));
        options.put("clothingPatterns", EnumOptions.of(ClothingPattern.values(), ClothingPattern::getLabel));
        options.put("fabricTypes", EnumOptions.of(FabricType.values(), FabricType::getLabel));
        return options;
    }

    private List<Map<String, Object>> buildClothingBrands() {
        List<Map<String, Object>> raw = clothingBrandRepository.findAll().stream()
                .sorted(Comparator.comparing(t -> Optional.ofNullable(t.getLabel()).orElse(""), String.CASE_INSENSITIVE_ORDER))
                .map(brand -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", brand.getId());
                    map.put("name", brand.getName());
                    map.put("label", Optional.ofNullable(brand.getLabel()).filter(l -> !l.isBlank()).orElse(brand.getName()));
                    map.put("segment", brand.getSegment() != null ? brand.getSegment().name() : null);
                    return map;
                })
                .collect(Collectors.toCollection(ArrayList::new));
        return CatalogRows.uniqueByName(raw);
    }

    private List<Map<String, Object>> buildClothingTypes() {
        List<Map<String, Object>> raw = clothingTypeRepository.findAll().stream()
                .sorted(Comparator.comparingInt(ClothingType::getSortOrder)
                        .thenComparing(t -> Optional.ofNullable(t.getLabel()).orElse(""), String.CASE_INSENSITIVE_ORDER))
                .map(type -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", type.getId());
                    map.put("name", type.getName());
                    map.put("label", Optional.ofNullable(type.getLabel()).filter(l -> !l.isBlank()).orElse(type.getName()));
                    map.put("group", type.getGroup() != null ? type.getGroup().name() : null);
                    map.put("sortOrder", type.getSortOrder());
                    // Audience -> allowed size systems (data/clothing/types.json); a missing audience hides the type.
                    map.put("sizeRules", CatalogRows.plainMap(type.getSizeRules()));
                    // fit / pattern / fabricType -> REQUIRED | OPTIONAL | HIDDEN.
                    map.put("fieldRules", CatalogRows.plainMap(type.getFieldRules()));
                    // Condition attributes follow the type group (data/attributes/clothing.json scopes).
                    List<String> attrKeys = type.getGroup() == null
                            ? new ArrayList<>()
                            : listingAttributeCatalogService
                                    .getDefinitions(ListingType.CLOTHING, type.getGroup().name())
                                    .stream()
                                    .map(AttributeDefinitionDto::getKey)
                                    .collect(Collectors.toCollection(ArrayList::new));
                    map.put("attributeKeys", attrKeys);
                    return map;
                })
                .collect(Collectors.toCollection(ArrayList::new));
        return CatalogRows.uniqueByName(raw);
    }

    private List<Map<String, Object>> buildSizeSystems() {
        return sizeSystemCatalog.all().stream().map(system -> {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("value", system.key());
            map.put("label", system.label());
            List<Map<String, Object>> values = system.values().stream()
                    .map(v -> {
                        Map<String, Object> entry = new LinkedHashMap<>();
                        entry.put("value", v.key());
                        entry.put("label", v.label());
                        return entry;
                    })
                    .collect(Collectors.toCollection(ArrayList::new));
            map.put("values", values);
            return map;
        }).collect(Collectors.toCollection(ArrayList::new));
    }
}
