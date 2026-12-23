package com.serhat.secondhand.listing.application.realestate;

import com.fasterxml.jackson.databind.JsonNode;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.seed.CatalogLegacyPruner;
import com.serhat.secondhand.core.seed.SeedGroup;
import com.serhat.secondhand.core.seed.SeedJsonReader;
import com.serhat.secondhand.core.seed.SeedTask;
import com.serhat.secondhand.core.seed.SeedValues;
import com.serhat.secondhand.listing.application.seed.LookupRow;
import com.serhat.secondhand.listing.application.seed.LookupSeeder;
import com.serhat.secondhand.listing.domain.entity.enums.common.SeedableLookup;
import com.serhat.secondhand.listing.domain.entity.enums.common.SpecFieldRule;
import com.serhat.secondhand.listing.domain.entity.enums.realestate.HeatingType;
import com.serhat.secondhand.listing.domain.entity.enums.realestate.ListingOwnerType;
import com.serhat.secondhand.listing.domain.entity.enums.realestate.RealEstateAdType;
import com.serhat.secondhand.listing.domain.entity.enums.realestate.RealEstateCategory;
import com.serhat.secondhand.listing.domain.entity.enums.realestate.RealEstateType;
import com.serhat.secondhand.listing.validation.realestate.RealEstateSpecFields;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BiConsumer;
import java.util.function.Supplier;

/**
 * Seeds real estate property types (category, picker order, field rules), ad types, heating types and owner types
 * from {@code realestate.json}. Unlike the other catalogs every row there carries a fixed {@code id}, so a row is
 * identified by id and its key may change; see {@link LookupSeeder#freeNames}.
 */
@Component
@RequiredArgsConstructor
public class RealEstateDataInitializer implements SeedTask {

    private static final String PATH = "data/realestate/realestate.json";
    /** Heating names of older catalogs and the key that replaced them. */
    private static final Map<String, String> RETIRED_HEATING = Map.of("Merkezi Sistem (Pay Ölçer)", "CENTRAL_SYSTEM");

    private final SeedJsonReader json;
    private final LookupSeeder lookupSeeder;
    private final CatalogLegacyPruner legacyPruner;

    @Override
    public String key() {
        return "realestate";
    }

    @Override
    public SeedGroup group() {
        return SeedGroup.LISTING_CATALOG;
    }

    @Override
    public Result<Void> run() {
        JsonNode root = json.tree(PATH);
        seed(root.path("propertyTypes"), RealEstateType.class, RealEstateType::new, "real_estate_types", this::propertyTypeDetails, Map.of());
        seed(root.path("adTypes"), RealEstateAdType.class, RealEstateAdType::new, "real_estate_ad_types", (type, node) -> { }, Map.of());
        seed(root.path("heatingTypes"), HeatingType.class, HeatingType::new, "heating_types", (type, node) -> { }, RETIRED_HEATING);
        seed(root.path("ownerTypes"), ListingOwnerType.class, ListingOwnerType::new, "listing_owner_types", (type, node) -> { }, Map.of());
        return Result.success();
    }

    private <T extends SeedableLookup> void seed(JsonNode nodes, Class<T> type, Supplier<T> factory, String table,
                                                 BiConsumer<T, JsonNode> details, Map<String, String> retired) {
        List<LookupRow<T>> rows = new ArrayList<>();
        for (JsonNode node : nodes) {
            rows.add(new LookupRow<>(UUID.fromString(node.path("id").asText()), node.path("key").asText(),
                    node.path("label").asText(), row -> details.accept(row, node)));
        }
        lookupSeeder.freeNames(type, rows);
        legacyPruner.prune(table, lookupSeeder.upsert(type, factory, rows).keySet(), retired);
    }

    private void propertyTypeDetails(RealEstateType type, JsonNode node) {
        String where = PATH + " / " + node.path("key").asText();
        type.setCategory(SeedValues.requiredEnum(RealEstateCategory.class, node.path("category").asText(), "category", where));
        type.setSortOrder(node.path("sortOrder").asInt(0));
        type.setFieldRules(fieldRules(node.path("fields"), where));
    }

    /** Every type names every field of {@link RealEstateSpecFields}; toggles cannot be REQUIRED. */
    private static Map<String, SpecFieldRule> fieldRules(JsonNode fields, String where) {
        Map<String, SpecFieldRule> rules = new LinkedHashMap<>();
        fields.properties().forEach(e -> rules.put(e.getKey(),
                SeedValues.requiredEnum(SpecFieldRule.class, e.getValue().asText(), e.getKey(), where)));
        if (!rules.keySet().equals(RealEstateSpecFields.ALL.keySet())) {
            throw new IllegalStateException(where + ": \"fields\" must rule exactly " + RealEstateSpecFields.ALL.keySet());
        }
        RealEstateSpecFields.ALL.values().stream()
                .filter(field -> field.toggle() && rules.get(field.name()) == SpecFieldRule.REQUIRED)
                .findFirst()
                .ifPresent(field -> {
                    throw new IllegalStateException(where + ": toggle " + field.name() + " cannot be REQUIRED");
                });
        return rules;
    }
}
