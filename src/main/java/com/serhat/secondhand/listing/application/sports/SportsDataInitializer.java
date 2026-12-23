package com.serhat.secondhand.listing.application.sports;

import com.fasterxml.jackson.databind.JsonNode;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.seed.CatalogLegacyPruner;
import com.serhat.secondhand.core.seed.SeedGroup;
import com.serhat.secondhand.core.seed.SeedJsonReader;
import com.serhat.secondhand.core.seed.SeedTask;
import com.serhat.secondhand.listing.application.seed.ConditionCatalog;
import com.serhat.secondhand.listing.application.seed.LookupRow;
import com.serhat.secondhand.listing.application.seed.LookupSeeder;
import com.serhat.secondhand.listing.domain.entity.enums.sports.SportCondition;
import com.serhat.secondhand.listing.domain.entity.enums.sports.SportDiscipline;
import com.serhat.secondhand.listing.domain.entity.enums.sports.SportEquipmentType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Seeds sport disciplines, equipment types (each under one discipline) and conditions from {@code sports.json}. */
@Component
@RequiredArgsConstructor
public class SportsDataInitializer implements SeedTask {

    private static final String PATH = "data/sports/sports.json";
    /** Equipment keys of older catalogs and the key that replaced them. */
    private static final Map<String, String> RETIRED_EQUIPMENT = Map.of(
            "FOOTBALL_CLUB_MERCHANDISE", "FOOTBALL_JERSEY",
            "BASKETBALL_MATCH_JERSEY", "BASKETBALL_JERSEY",
            "BASKETBALL_AUTOGRAPHED", "BASKETBALL_JERSEY");

    private final SeedJsonReader json;
    private final LookupSeeder lookupSeeder;
    private final CatalogLegacyPruner legacyPruner;
    private final ConditionCatalog conditionCatalog;

    @Override
    public String key() {
        return "sports";
    }

    @Override
    public SeedGroup group() {
        return SeedGroup.LISTING_CATALOG;
    }

    @Override
    public Result<Void> run() {
        JsonNode root = json.tree(PATH);
        Map<String, SportDiscipline> disciplines = lookupSeeder.upsert(SportDiscipline.class, SportDiscipline::new,
                LookupRow.listOf("sport-discipline:", root.path("disciplines")));

        List<LookupRow<SportEquipmentType>> equipment = new ArrayList<>();
        for (JsonNode node : root.path("equipmentTypes")) {
            String key = node.path("key").asText();
            SportDiscipline discipline = disciplines.get(node.path("discipline").asText());
            if (discipline == null) {
                throw new IllegalStateException(PATH + ": equipment type " + key + " names no known discipline");
            }
            equipment.add(LookupRow.of("sport-equipment-type:", key, node.path("label").asText(),
                    type -> type.setDiscipline(discipline)));
        }
        Map<String, SportEquipmentType> equipmentTypes =
                lookupSeeder.upsert(SportEquipmentType.class, SportEquipmentType::new, equipment);
        Map<String, SportCondition> conditions = lookupSeeder.upsert(SportCondition.class, SportCondition::new,
                conditionCatalog.rows("sport-condition:", root.path("conditions"), PATH));

        // equipment references discipline, so it goes first
        legacyPruner.prune("sport_equipment_types", equipmentTypes.keySet(), RETIRED_EQUIPMENT);
        legacyPruner.prune("sport_disciplines", disciplines.keySet());
        legacyPruner.prune("sport_conditions", conditions.keySet(), Map.of("EXCELLENT", "LIKE_NEW"));
        return Result.success();
    }
}
