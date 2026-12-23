package com.serhat.secondhand.listing.application.sports;

import java.util.function.Supplier;
import java.util.Map;
import java.util.List;
import java.util.LinkedHashMap;
import java.util.HashMap;
import com.serhat.secondhand.listing.application.seed.LookupSeeder;
import com.serhat.secondhand.listing.application.seed.ConditionCatalog;
import com.serhat.secondhand.listing.application.seed.LookupRow;
import com.serhat.secondhand.core.seed.SeedJsonReader;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.seed.CatalogLegacyPruner;
import com.serhat.secondhand.listing.domain.entity.SportsListing;
import com.serhat.secondhand.listing.domain.entity.enums.sports.SportCondition;
import com.serhat.secondhand.listing.domain.entity.enums.sports.SportDiscipline;
import com.serhat.secondhand.listing.domain.entity.enums.sports.SportEquipmentType;
import com.serhat.secondhand.listing.validation.sports.SportsRequiredFieldsValidator;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.io.InputStream;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class SportsDataInitializerTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void everyDisciplineInCatalog_hasMatchingEquipmentTypes() throws Exception {
        ClassPathResource resource = new ClassPathResource("data/sports/sports.json");
        assertThat(resource.exists()).isTrue();

        JsonNode root;
        try (InputStream is = resource.getInputStream()) {
            root = objectMapper.readTree(is);
        }

        JsonNode disciplinesNode = root.get("disciplines");
        JsonNode equipmentTypesNode = root.get("equipmentTypes");

        assertThat(disciplinesNode).isNotNull();
        assertThat(equipmentTypesNode).isNotNull();

        List<String> equipmentKeys = new ArrayList<>();
        for (JsonNode eq : equipmentTypesNode) {
            equipmentKeys.add(eq.get("key").asText().toUpperCase(Locale.ROOT));
        }

        List<String> uncoveredDisciplines = new ArrayList<>();
        for (JsonNode disc : disciplinesNode) {
            String discKey = disc.get("key").asText().toUpperCase(Locale.ROOT);
            boolean hasMatch = equipmentKeys.stream().anyMatch(eqKey ->
                    eqKey.startsWith(discKey + "_") || (discKey.equals("OTHER") && eqKey.equals("OTHER_EQUIPMENT"))
            );
            if (!hasMatch) {
                uncoveredDisciplines.add(discKey);
            }
        }

        assertThat(uncoveredDisciplines)
                .as("All sports disciplines in sports.json must have corresponding equipment types")
                .isEmpty();
    }

    @Test
    void sportsRequiredFieldsValidator_validatesRequiredFields() {
        SportsRequiredFieldsValidator validator = new SportsRequiredFieldsValidator();

        assertThat(validator.validate(null).isError()).isTrue();

        SportsListing listing = new SportsListing();
        assertThat(validator.validate(listing).isError()).isTrue();
        assertThat(validator.validate(listing).getErrorCode()).isEqualTo("SPORT_DISCIPLINE_REQUIRED");

        SportDiscipline discipline = new SportDiscipline();
        discipline.setName("RUNNING");
        listing.setDiscipline(discipline);
        assertThat(validator.validate(listing).isError()).isTrue();
        assertThat(validator.validate(listing).getErrorCode()).isEqualTo("SPORT_EQUIPMENT_TYPE_REQUIRED");

        SportEquipmentType eqType = new SportEquipmentType();
        eqType.setName("RUNNING_SHOES");
        listing.setEquipmentType(eqType);
        assertThat(validator.validate(listing).isError()).isTrue();
        assertThat(validator.validate(listing).getErrorCode()).isEqualTo("SPORT_CONDITION_REQUIRED");

        SportCondition condition = new SportCondition();
        condition.setName("NEW");
        listing.setCondition(condition);

        Result<Void> validResult = validator.validate(listing);
        assertThat(validResult.isSuccess()).isTrue();
    }

    @Test
    void run_seedsEveryRowOfTheFile_andLinksEquipmentToItsDiscipline() {
        LookupSeeder lookupSeeder = mock(LookupSeeder.class);
        CatalogLegacyPruner pruner = mock(CatalogLegacyPruner.class);
        Map<Class<?>, Map<String, ?>> seeded = new HashMap<>();
        when(lookupSeeder.upsert(any(), any(), any())).thenAnswer(inv -> {
            Class<?> type = inv.getArgument(0);
            Map<String, Object> rows = new LinkedHashMap<>();
            for (LookupRow<Object> row : inv.<List<LookupRow<Object>>>getArgument(2)) {
                Object entity = inv.<Supplier<Object>>getArgument(1).get();
                row.details().accept(entity);
                if (entity instanceof SportDiscipline discipline) {
                    discipline.setName(row.key());
                }
                rows.put(row.key(), entity);
            }
            seeded.put(type, rows);
            return rows;
        });

        Result<Void> result = new SportsDataInitializer(new SeedJsonReader(objectMapper), lookupSeeder, pruner,
                new ConditionCatalog(new SeedJsonReader(objectMapper))).run();

        assertThat(result.isSuccess()).isTrue();
        assertThat(seeded.get(SportDiscipline.class)).hasSize(29);
        assertThat(seeded.get(SportCondition.class)).hasSize(5);
        assertThat(seeded.get(SportEquipmentType.class)).hasSizeGreaterThan(80).allSatisfy((key, row) ->
                assertThat(((SportEquipmentType) row).getDiscipline()).as(key).isNotNull());
        Set<String> equipmentKeys = seeded.get(SportEquipmentType.class).keySet();
        verify(pruner).prune(eq("sport_equipment_types"), eq(equipmentKeys),
                argThat(retired -> equipmentKeys.containsAll(retired.values())
                        && retired.keySet().stream().noneMatch(equipmentKeys::contains)));
    }
}
