package com.serhat.secondhand.listing.application.catalog;

import com.serhat.secondhand.core.util.EnumOptions;
import com.serhat.secondhand.listing.application.attribute.ListingAttributeCatalogService;
import com.serhat.secondhand.listing.domain.dto.response.attribute.AttributeDefinitionDto;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.listing.domain.entity.enums.electronic.ElectronicCondition;
import com.serhat.secondhand.listing.domain.entity.enums.electronic.ElectronicConnectionType;
import com.serhat.secondhand.listing.domain.entity.enums.electronic.ElectronicModelVariant;
import com.serhat.secondhand.listing.domain.entity.enums.electronic.ElectronicType;
import com.serhat.secondhand.listing.domain.entity.enums.electronic.Processor;
import com.serhat.secondhand.listing.domain.entity.enums.electronic.StorageType;
import com.serhat.secondhand.listing.domain.repository.electronics.ElectronicBrandRepository;
import com.serhat.secondhand.listing.domain.repository.electronics.ElectronicModelRepository;
import com.serhat.secondhand.listing.domain.repository.electronics.ElectronicModelVariantRepository;
import com.serhat.secondhand.listing.domain.repository.electronics.ElectronicTypeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

/** Electronic types, brands and models with their variants, and the fixed electronics enums. */
@Component
@Order(2)
@RequiredArgsConstructor
class ElectronicsCatalogSection implements CatalogSection {

    private final ElectronicTypeRepository electronicTypeRepository;
    private final ElectronicBrandRepository electronicBrandRepository;
    private final ElectronicModelRepository electronicModelRepository;
    private final ElectronicModelVariantRepository electronicModelVariantRepository;
    private final ListingAttributeCatalogService listingAttributeCatalogService;

    @Override
    public Map<String, Object> rows() {
        Map<String, Object> rows = new LinkedHashMap<>();
        rows.put("electronicTypes", buildElectronicTypes());
        rows.put("electronicBrands", buildElectronicBrands());
        rows.put("electronicModels", buildElectronicModels());
        return rows;
    }

    @Override
    public Map<String, Object> options() {
        Map<String, Object> options = new LinkedHashMap<>();
        options.put("processors", EnumOptions.of(Processor.values(), Processor::getLabel));
        options.put("storageTypes", EnumOptions.of(StorageType.values(), StorageType::getLabel));
        options.put("electronicConnectionTypes", EnumOptions.of(ElectronicConnectionType.values(), ElectronicConnectionType::getLabel));
        options.put("electronicConditions", EnumOptions.of(ElectronicCondition.values(), ElectronicCondition::getLabel));
        return options;
    }

    private List<Map<String, Object>> buildElectronicTypes() {
        List<Map<String, Object>> raw = electronicTypeRepository.findAll().stream()
                .sorted(Comparator.comparingInt(ElectronicType::getSortOrder)
                        .thenComparing(t -> Optional.ofNullable(t.getLabel()).orElse(""), String.CASE_INSENSITIVE_ORDER))
                .map(type -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", type.getId());
                    map.put("name", type.getName());
                    map.put("label", Optional.ofNullable(type.getLabel()).filter(l -> !l.isBlank()).orElse(type.getName()));
                    map.put("sortOrder", type.getSortOrder());
                    // Spec field -> REQUIRED | OPTIONAL | HIDDEN (data/electronics/types.json); drives form and filters.
                    map.put("fieldRules", CatalogRows.plainMap(type.getFieldRules()));
                    // Attribute keys this type defines (data/attributes/electronics.json); attribute filters follow them.
                    map.put("attributeKeys", listingAttributeCatalogService
                            .getDefinitions(ListingType.ELECTRONICS, type.getName())
                            .stream()
                            .map(AttributeDefinitionDto::getKey)
                            .collect(Collectors.toCollection(ArrayList::new)));
                    return map;
                })
                .collect(Collectors.toCollection(ArrayList::new));
        return CatalogRows.uniqueByName(raw);
    }

    private List<Map<String, Object>> buildElectronicBrands() {
        List<Map<String, Object>> raw = electronicBrandRepository.findAll().stream()
                .map(brand -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", brand.getId());
                    map.put("name", brand.getName());
                    map.put("label", Optional.ofNullable(brand.getLabel()).filter(l -> !l.isBlank()).orElse(brand.getName()));
                    return map;
                })
                .collect(Collectors.toCollection(ArrayList::new));
        return CatalogRows.uniqueByName(raw);
    }

    private List<Map<String, Object>> buildElectronicModels() {
        // Variants ride along with their model so the form can pick one without another request.
        Map<UUID, List<Map<String, Object>>> variantsByModel = new HashMap<>();
        electronicModelVariantRepository.findAll().stream()
                .sorted(Comparator.comparingInt(ElectronicModelVariant::getSortOrder))
                .forEach(v -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", v.getId());
                    map.put("name", v.getName());
                    map.put("ram", v.getRam());
                    map.put("storage", v.getStorage());
                    map.put("storageType", v.getStorageType() != null ? v.getStorageType().name() : null);
                    map.put("processor", v.getProcessor() != null ? v.getProcessor().name() : null);
                    map.put("chipset", v.getChipset());
                    map.put("gpuModel", v.getGpuModel());
                    map.put("specs", CatalogRows.plainMap(v.getSpecs()));
                    variantsByModel.computeIfAbsent(v.getModel().getId(), k -> new ArrayList<>()).add(map);
                });
        List<Map<String, Object>> raw = electronicModelRepository.findAll().stream()
                .map(model -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", model.getId());
                    map.put("name", model.getName());
                    map.put("brandId", model.getBrand() != null ? model.getBrand().getId() : null);
                    map.put("typeId", model.getType() != null ? model.getType().getId() : null);
                    map.put("releaseYear", model.getReleaseYear());
                    map.put("isLegacy", Boolean.TRUE.equals(model.getIsLegacy()));
                    map.put("aliases", CatalogRows.plainList(model.getAliases()));
                    map.put("specs", CatalogRows.plainMap(model.getSpecs()));
                    List<Map<String, Object>> colorList = model.getColors() == null
                            ? new ArrayList<>()
                            : model.getColors().stream().map(c -> {
                                Map<String, Object> color = new LinkedHashMap<>();
                                color.put("name", c.getName());
                                color.put("color", c.getColor() != null ? c.getColor().name() : null);
                                return color;
                            }).collect(Collectors.toCollection(ArrayList::new));
                    map.put("colors", colorList);
                    map.put("variants", variantsByModel.getOrDefault(model.getId(), new ArrayList<>()));
                    map.put("catalogSource", model.getSource());
                    return map;
                })
                .collect(Collectors.toCollection(ArrayList::new));
        return CatalogRows.uniqueBy(raw, item -> {
            String name = CatalogRows.nameKey(item);
            return name.isBlank() ? "" : item.get("brandId") + ":" + item.get("typeId") + ":" + name;
        });
    }
}
