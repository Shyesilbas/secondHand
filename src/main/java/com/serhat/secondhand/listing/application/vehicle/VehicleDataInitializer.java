package com.serhat.secondhand.listing.application.vehicle;

import com.fasterxml.jackson.core.type.TypeReference;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.seed.SeedGroup;
import com.serhat.secondhand.core.seed.SeedJsonReader;
import com.serhat.secondhand.core.seed.SeedKeyNormalizer;
import com.serhat.secondhand.core.seed.SeedTask;
import com.serhat.secondhand.core.seed.SeedValues;
import com.serhat.secondhand.listing.application.seed.LookupRow;
import com.serhat.secondhand.listing.application.seed.LookupSeeder;
import com.serhat.secondhand.listing.application.vehicle.dto.VehicleBrandCatalogDto;
import com.serhat.secondhand.listing.application.vehicle.dto.VehicleBrandTypeFileDto;
import com.serhat.secondhand.listing.application.vehicle.dto.VehicleSeedModelDto;
import com.serhat.secondhand.listing.application.vehicle.dto.VehicleTypeDefinitionDto;
import com.serhat.secondhand.listing.domain.entity.enums.common.SpecFieldRule;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.BodyType;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.CarBrand;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleType;
import com.serhat.secondhand.listing.validation.vehicle.VehicleSpecFields;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Seeds the vehicle catalog from {@code data/vehicles}: types with body types and field rules ({@code types.json}),
 * brands ({@code brands.json}) and one model file per brand and type ({@link VehicleModelSeeder}); then removes
 * what left the files ({@link VehicleCatalogPruner}). Any invalid entry fails the seed with its file and model named.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class VehicleDataInitializer implements SeedTask {

    private static final String BASE_PATH = "data/vehicles/";
    private static final String BRANDS_PATH = BASE_PATH + "brands.json";
    private static final String TYPES_PATH = BASE_PATH + "types.json";

    private final SeedJsonReader json;
    private final LookupSeeder lookupSeeder;
    private final EntityManager entityManager;
    private final VehicleCatalogPruner pruner;

    @Override
    public String key() {
        return "vehicle";
    }

    @Override
    public SeedGroup group() {
        return SeedGroup.LISTING_CATALOG;
    }

    @Override
    public Result<Void> run() {
        Map<String, VehicleType> types = lookupSeeder.upsert(VehicleType.class, VehicleType::new, typeRows());
        List<VehicleBrandCatalogDto> brandCatalogs = json.read(BRANDS_PATH, new TypeReference<>() {});
        Map<String, CarBrand> brands = lookupSeeder.upsert(CarBrand.class, CarBrand::new, brandCatalogs.stream()
                .map(b -> LookupRow.<CarBrand>of("vehicle-brand:", b.getBrand(), b.getDisplayName()))
                .toList());

        VehicleModelSeeder modelSeeder = new VehicleModelSeeder(entityManager);
        for (VehicleBrandCatalogDto brandCatalog : brandCatalogs) {
            CarBrand brand = brands.get(SeedKeyNormalizer.toKey(brandCatalog.getBrand()));
            for (VehicleBrandTypeFileDto typeFile : brandCatalog.getSupportedTypes()) {
                VehicleType type = types.get(SeedKeyNormalizer.toKey(typeFile.getType()));
                if (type == null) {
                    throw new IllegalStateException(BRANDS_PATH + ": brand " + brandCatalog.getBrand() + " uses vehicle type "
                            + typeFile.getType() + " which " + TYPES_PATH + " does not define");
                }
                String file = BASE_PATH + typeFile.getDataFile();
                List<VehicleSeedModelDto> models = json.read(file, new TypeReference<>() {});
                models.forEach(model -> modelSeeder.seed(brand, type, model, file));
            }
        }
        VehicleModelSeeder.SeededIds seeded = modelSeeder.finish();
        pruner.prune(types, brands.keySet(), seeded);
        log.info("Vehicles: {} types, {} brands, {} models, {} generations, {} versions", types.size(), brands.size(),
                seeded.models().size(), seeded.generations().size(), seeded.versions().size());
        return Result.success();
    }

    private List<LookupRow<VehicleType>> typeRows() {
        List<VehicleTypeDefinitionDto> definitions = json.read(TYPES_PATH, new TypeReference<>() {});
        List<LookupRow<VehicleType>> rows = new ArrayList<>();
        for (VehicleTypeDefinitionDto definition : definitions) {
            String where = TYPES_PATH + " / " + definition.getType();
            if (definition.getBodyTypes() == null || definition.getBodyTypes().isEmpty()) {
                throw new IllegalStateException(where + ": lists no bodyTypes");
            }
            List<BodyType> bodyTypes = definition.getBodyTypes().stream()
                    .map(raw -> SeedValues.requiredEnum(BodyType.class, raw, "bodyTypes", where))
                    .toList();
            Map<String, SpecFieldRule> rules = fieldRules(definition.getFields(), where);
            rows.add(LookupRow.of("vehicle-type:", definition.getType(), definition.getLabel(), type -> {
                type.setSortOrder(definition.getSortOrder() == null ? 0 : definition.getSortOrder());
                type.setBodyTypes(new ArrayList<>(bodyTypes));
                type.setFieldRules(rules);
            }));
        }
        return rows;
    }

    /** Every type names every field of {@link VehicleSpecFields}. */
    private static Map<String, SpecFieldRule> fieldRules(Map<String, String> fields, String where) {
        if (fields == null || !fields.keySet().equals(VehicleSpecFields.ALL.keySet())) {
            throw new IllegalStateException(where + ": fields must name exactly " + VehicleSpecFields.ALL.keySet());
        }
        Map<String, SpecFieldRule> rules = new LinkedHashMap<>();
        fields.forEach((field, rule) -> rules.put(field, SeedValues.requiredEnum(SpecFieldRule.class, rule, field, where)));
        return rules;
    }
}
