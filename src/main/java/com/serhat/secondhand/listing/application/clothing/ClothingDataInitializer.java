package com.serhat.secondhand.listing.application.clothing;

import com.fasterxml.jackson.databind.JsonNode;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.seed.CatalogLegacyPruner;
import com.serhat.secondhand.core.seed.SeedGroup;
import com.serhat.secondhand.core.seed.SeedJsonReader;
import com.serhat.secondhand.core.seed.SeedTask;
import com.serhat.secondhand.core.seed.SeedValues;
import com.serhat.secondhand.listing.application.seed.LookupRow;
import com.serhat.secondhand.listing.application.seed.LookupSeeder;
import com.serhat.secondhand.listing.application.size.SizeSystemCatalog;
import com.serhat.secondhand.listing.domain.entity.enums.clothing.BrandSegment;
import com.serhat.secondhand.listing.domain.entity.enums.clothing.ClothingAudience;
import com.serhat.secondhand.listing.domain.entity.enums.clothing.ClothingBrand;
import com.serhat.secondhand.listing.domain.entity.enums.clothing.ClothingGroup;
import com.serhat.secondhand.listing.domain.entity.enums.clothing.ClothingType;
import com.serhat.secondhand.listing.domain.entity.enums.common.SpecFieldRule;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Seeds clothing brands (with price segment) and types (group, picker order, size systems per audience, field
 * rules) from {@code data/clothing/brands.json} and {@code types.json}. Rows the files no longer name are pruned.
 * Fails on an unknown group, segment, audience, size system or field rule.
 */
@Component
@RequiredArgsConstructor
public class ClothingDataInitializer implements SeedTask {

    private static final String BRANDS_PATH = "data/clothing/brands.json";
    private static final String TYPES_PATH = "data/clothing/types.json";

    private final SeedJsonReader json;
    private final LookupSeeder lookupSeeder;
    private final CatalogLegacyPruner legacyPruner;
    private final SizeSystemCatalog sizeCatalog;

    @Override
    public String key() {
        return "clothing";
    }

    @Override
    public SeedGroup group() {
        return SeedGroup.LISTING_CATALOG;
    }

    @Override
    public Result<Void> run() {
        Map<String, ClothingBrand> brands = lookupSeeder.upsert(ClothingBrand.class, ClothingBrand::new, brandRows());
        Map<String, ClothingType> types = lookupSeeder.upsert(ClothingType.class, ClothingType::new, typeRows());
        legacyPruner.prune("clothing_brands", brands.keySet());
        legacyPruner.prune("clothing_types", types.keySet());
        return Result.success();
    }

    private List<LookupRow<ClothingBrand>> brandRows() {
        List<LookupRow<ClothingBrand>> rows = new ArrayList<>();
        for (JsonNode node : json.tree(BRANDS_PATH)) {
            String key = node.path("key").asText();
            BrandSegment segment = SeedValues.requiredEnum(BrandSegment.class, node.path("segment").asText(),
                    "segment", BRANDS_PATH + " / " + key);
            rows.add(LookupRow.of("clothing-brand:", key, node.path("label").asText(), brand -> brand.setSegment(segment)));
        }
        return rows;
    }

    private List<LookupRow<ClothingType>> typeRows() {
        List<LookupRow<ClothingType>> rows = new ArrayList<>();
        for (JsonNode node : json.tree(TYPES_PATH)) {
            String key = node.path("key").asText();
            String where = TYPES_PATH + " / " + key;
            ClothingGroup group = SeedValues.requiredEnum(ClothingGroup.class, node.path("group").asText(), "group", where);
            Map<String, List<String>> sizeRules = sizeRules(node.path("sizes"), where);
            Map<String, SpecFieldRule> fieldRules = new LinkedHashMap<>();
            node.path("fields").properties().forEach(e -> fieldRules.put(e.getKey(),
                    SeedValues.requiredEnum(SpecFieldRule.class, e.getValue().asText(), e.getKey(), where)));
            rows.add(LookupRow.of("clothing-type:", key, node.path("label").asText(), type -> {
                type.setGroup(group);
                type.setSortOrder(node.path("sortOrder").asInt(0));
                type.setSizeRules(sizeRules);
                type.setFieldRules(fieldRules);
            }));
        }
        return rows;
    }

    /** Size systems per audience; every named audience needs at least one system that sizes.json defines. */
    private Map<String, List<String>> sizeRules(JsonNode sizes, String where) {
        if (sizes.isEmpty()) {
            throw new IllegalStateException(where + ": type has no sizes");
        }
        Map<String, List<String>> rules = new LinkedHashMap<>();
        sizes.properties().forEach(e -> {
            SeedValues.requiredEnum(ClothingAudience.class, e.getKey(), "audience", where);
            List<String> systems = new ArrayList<>();
            for (JsonNode system : e.getValue()) {
                if (!sizeCatalog.contains(system.asText())) {
                    throw new IllegalStateException(where + ": unknown size system " + system.asText());
                }
                systems.add(system.asText());
            }
            if (systems.isEmpty()) {
                throw new IllegalStateException(where + ": no size system for " + e.getKey());
            }
            rules.put(e.getKey(), systems);
        });
        return rules;
    }
}
