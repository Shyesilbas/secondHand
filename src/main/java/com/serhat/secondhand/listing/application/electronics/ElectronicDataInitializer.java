package com.serhat.secondhand.listing.application.electronics;

import com.fasterxml.jackson.core.type.TypeReference;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.seed.SeedGroup;
import com.serhat.secondhand.core.seed.SeedJsonReader;
import com.serhat.secondhand.core.seed.SeedKeyNormalizer;
import com.serhat.secondhand.core.seed.SeedTask;
import com.serhat.secondhand.core.seed.SeedValues;
import com.serhat.secondhand.listing.application.electronics.dto.ElectronicBrandCatalogDto;
import com.serhat.secondhand.listing.application.electronics.dto.ElectronicBrandTypeFileDto;
import com.serhat.secondhand.listing.application.electronics.dto.ElectronicSeedModelDto;
import com.serhat.secondhand.listing.application.electronics.dto.ElectronicTypeDefinitionDto;
import com.serhat.secondhand.listing.application.seed.LookupRow;
import com.serhat.secondhand.listing.application.seed.LookupSeeder;
import com.serhat.secondhand.listing.domain.entity.enums.common.Color;
import com.serhat.secondhand.listing.domain.entity.enums.electronic.ElectronicBrand;
import com.serhat.secondhand.listing.domain.entity.enums.electronic.ElectronicModel;
import com.serhat.secondhand.listing.domain.entity.enums.electronic.ElectronicModelColor;
import com.serhat.secondhand.listing.domain.entity.enums.electronic.ElectronicModelVariant;
import com.serhat.secondhand.listing.domain.entity.enums.electronic.ElectronicType;
import com.serhat.secondhand.listing.domain.entity.enums.electronic.Processor;
import com.serhat.secondhand.listing.domain.entity.enums.electronic.StorageType;
import com.serhat.secondhand.listing.domain.repository.electronics.ElectronicModelVariantRepository;
import com.serhat.secondhand.listing.validation.electronics.ElectronicSpecFields;
import com.serhat.secondhand.core.seed.CatalogLegacyPruner;
import com.serhat.secondhand.listing.domain.repository.electronics.ElectronicModelRepository;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Seeds electronics reference data: types with their field rules ({@code types.json}), brands
 * ({@code brands.json}) and per brand/type model files with optional catalog facts (specs, official colors,
 * variants). Upserts by deterministic ids; the JSON is the truth for labels, rules and catalog facts.
 * Models and variants the JSON no longer lists are removed unless a listing points to them.
 * Any invalid entry fails the seed with the file and model named.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ElectronicDataInitializer implements SeedTask {

    private static final String BASE_PATH = "data/electronics/";
    private static final String BRANDS_INDEX = BASE_PATH + "brands.json";
    private static final String TYPES_FILE = BASE_PATH + "types.json";

    private final SeedJsonReader json;
    private final LookupSeeder lookupSeeder;
    private final EntityManager entityManager;
    private final ElectronicModelRepository modelRepository;
    private final ElectronicModelVariantRepository variantRepository;
    private final CatalogLegacyPruner legacyPruner;

    @Override
    public String key() {
        return "electronics";
    }

    @Override
    public SeedGroup group() {
        return SeedGroup.LISTING_CATALOG;
    }

    @Override
    public Result<Void> run() {
        Map<String, ElectronicTypeDefinitionDto> definitions = loadTypeDefinitions();
        Map<String, ElectronicType> types = lookupSeeder.upsert(ElectronicType.class, ElectronicType::new, typeRows(definitions));
        List<ElectronicBrandCatalogDto> brandCatalogs = json.read(BRANDS_INDEX, new TypeReference<>() {});
        Map<String, ElectronicBrand> brands = lookupSeeder.upsert(ElectronicBrand.class, ElectronicBrand::new,
                brandCatalogs.stream()
                        .map(b -> LookupRow.<ElectronicBrand>of("electronic-brand:", b.getBrand(), b.getDisplayName()))
                        .toList());

        // Loaded once and written on the final flush: a query per row would flush everything seeded so far each time.
        Map<String, ElectronicModel> modelsByKey = new HashMap<>();
        entityManager.createQuery("SELECT m FROM ElectronicModel m", ElectronicModel.class).getResultList().stream()
                .filter(m -> m.getType() != null)
                .forEach(m -> modelsByKey.putIfAbsent(modelKey(m.getBrand(), m.getType(), m.getName()), m));
        Map<UUID, List<ElectronicModelVariant>> variantsByModel = entityManager
                .createQuery("SELECT v FROM ElectronicModelVariant v", ElectronicModelVariant.class).getResultList().stream()
                .collect(Collectors.groupingBy(v -> v.getModel().getId()));
        Set<UUID> seededModels = new HashSet<>();
        int variants = 0;
        for (ElectronicBrandCatalogDto brandCatalog : brandCatalogs) {
            ElectronicBrand brand = brands.get(SeedKeyNormalizer.toKey(brandCatalog.getBrand()));
            for (ElectronicBrandTypeFileDto typeFile : brandCatalog.getSupportedTypes()) {
                ElectronicType type = types.get(SeedKeyNormalizer.toKey(typeFile.getType()));
                if (type == null) {
                    throw new IllegalArgumentException("brands.json: " + brandCatalog.getBrand()
                            + " uses type " + typeFile.getType() + " that types.json does not define");
                }
                List<ElectronicSeedModelDto> dtos = json.read(BASE_PATH + typeFile.getDataFile(), new TypeReference<>() {});
                for (ElectronicSeedModelDto dto : dtos) {
                    String where = typeFile.getDataFile() + " / " + dto.getName();
                    ElectronicModel model = upsertModel(brand, type, dto, modelsByKey, where);
                    if (!seededModels.add(model.getId())) {
                        throw new IllegalArgumentException(where + ": listed twice for " + brand.getName() + " / " + type.getName());
                    }
                    variants += seedVariants(model, dto, variantsByModel.getOrDefault(model.getId(), List.of()), where);
                }
            }
        }
        entityManager.flush();
        int stale = modelRepository.deleteStaleUnreferenced(SeedValues.uuidArray(seededModels));
        legacyPruner.prune("electronic_brands", brands.keySet());
        legacyPruner.prune("electronic_types", types.keySet());
        log.info("Electronics: {} types, {} brands, {} models, {} variants; {} stale model(s) removed", types.size(),
                brands.size(), seededModels.size(), variants, stale);
        return Result.success();
    }

    // ── Types ───────────────────────────────────────────────────────────

    Map<String, ElectronicTypeDefinitionDto> loadTypeDefinitions() {
        List<ElectronicTypeDefinitionDto> list = json.read(TYPES_FILE, new TypeReference<>() {});
        Map<String, ElectronicTypeDefinitionDto> byType = new LinkedHashMap<>();
        for (ElectronicTypeDefinitionDto def : list) {
            String type = SeedKeyNormalizer.toKey(def.getType());
            if (def.getFields() == null || !def.getFields().keySet().equals(ElectronicSpecFields.ALL.keySet())) {
                throw new IllegalArgumentException("types.json: " + type + " must name exactly these fields "
                        + ElectronicSpecFields.ALL.keySet() + " (null rule values are not allowed)");
            }
            if (def.getFields().containsValue(null)) {
                throw new IllegalArgumentException("types.json: " + type + " has a field without a rule");
            }
            if (byType.put(type, def) != null) {
                throw new IllegalArgumentException("types.json: duplicate type " + type);
            }
        }
        return byType;
    }

    private static List<LookupRow<ElectronicType>> typeRows(Map<String, ElectronicTypeDefinitionDto> definitions) {
        List<LookupRow<ElectronicType>> rows = new ArrayList<>();
        definitions.forEach((key, def) -> rows.add(LookupRow.of("electronic-type:", key, def.getLabel(), type -> {
            type.setSortOrder(def.getSortOrder() != null ? def.getSortOrder() : 0);
            type.setFieldRules(new LinkedHashMap<>(def.getFields()));
        })));
        return rows;
    }

    // ── Models ──────────────────────────────────────────────────────────

    private static String modelKey(ElectronicBrand brand, ElectronicType type, String name) {
        return brand.getName() + ":" + type.getName() + ":" + SeedValues.upper(name).trim();
    }

    ElectronicModel upsertModel(ElectronicBrand brand, ElectronicType type, ElectronicSeedModelDto dto,
                                Map<String, ElectronicModel> modelsByKey, String where) {
        SeedValues.requireText(dto.getName(), "model name", where);
        boolean hasFacts = (dto.getSpecs() != null && !dto.getSpecs().isEmpty())
                || (dto.getColors() != null && !dto.getColors().isEmpty())
                || (dto.getVariants() != null && !dto.getVariants().isEmpty());
        if (hasFacts) {
            SeedValues.requireSource(dto.getSource(), where);
        } else if (dto.getSource() != null) {
            throw new IllegalArgumentException(where + ": source without specs, colors or variants");
        }
        Map<String, Object> specs = checkSpecs(dto.getSpecs(), Set.of(), where);
        List<ElectronicModelColor> colors = checkColors(dto.getColors(), where);

        String key = modelKey(brand, type, dto.getName());
        ElectronicModel model = modelsByKey.get(key);
        boolean created = model == null;
        if (created) {
            model = new ElectronicModel();
            model.setId(SeedValues.stableId("electronic-model:" + key));
            model.setBrand(brand);
            model.setType(type);
            model.setName(dto.getName());
            modelsByKey.put(key, model);
        }
        model.setReleaseYear(dto.getReleaseYear());
        model.setIsLegacy(Boolean.TRUE.equals(dto.getIsLegacy()));
        model.setAliases(aliases(brand, dto, where));
        model.setSpecs(specs);
        model.setColors(colors);
        model.setSource(hasFacts ? dto.getSource() : null);
        if (created) {
            entityManager.persist(model);
        }
        return model;
    }

    /** "Brand + model" plus the file's extra names; a name the seeder already covers is a repeat and fails. */
    private static List<String> aliases(ElectronicBrand brand, ElectronicSeedModelDto dto, String where) {
        Set<String> seen = new HashSet<>();
        seen.add(SeedValues.upper(dto.getName()).trim());
        List<String> aliases = new ArrayList<>();
        String name = dto.getName().trim();
        if (!SeedValues.upper(name).startsWith(SeedValues.upper(brand.getLabel()))) {
            String full = brand.getLabel() + " " + name;
            seen.add(SeedValues.upper(full));
            aliases.add(full);
        }
        for (String alias : dto.getAliases() == null ? List.<String>of() : dto.getAliases()) {
            if (alias == null || alias.isBlank() || !seen.add(SeedValues.upper(alias).trim())) {
                throw new IllegalArgumentException(where + ": alias '" + alias + "' is blank or repeats another name of the model");
            }
            aliases.add(alias.trim());
        }
        return aliases;
    }

    private int seedVariants(ElectronicModel model, ElectronicSeedModelDto dto,
                             List<ElectronicModelVariant> existing, String where) {
        Map<UUID, ElectronicModelVariant> existingById = new HashMap<>();
        existing.forEach(v -> existingById.put(v.getId(), v));
        Set<UUID> keep = new HashSet<>();
        List<ElectronicSeedModelDto.Variant> variants = dto.getVariants() != null ? dto.getVariants() : List.of();
        int order = 0;
        for (ElectronicSeedModelDto.Variant v : variants) {
            String vWhere = where + " / " + v.getName();
            if (v.getName() == null || v.getName().isBlank()) {
                throw new IllegalArgumentException(where + ": variant without a name");
            }
            UUID id = SeedValues.stableId("electronic-variant:" + model.getId() + ":" + SeedValues.upper(v.getName()).trim());
            if (!keep.add(id)) {
                throw new IllegalArgumentException(vWhere + ": duplicate variant name");
            }
            requirePositive(v.getRam(), "ram", vWhere);
            requirePositive(v.getStorage(), "storage", vWhere);
            ElectronicModelVariant variant = existingById.get(id);
            boolean created = variant == null;
            if (created) {
                variant = new ElectronicModelVariant();
                variant.setId(id);
                variant.setModel(model);
            }
            variant.setName(v.getName().trim());
            variant.setSortOrder(order++);
            variant.setRam(v.getRam());
            variant.setStorage(v.getStorage());
            variant.setStorageType(SeedValues.optionalEnum(StorageType.class, v.getStorageType(), "storageType", vWhere));
            variant.setProcessor(SeedValues.optionalEnum(Processor.class, v.getProcessor(), "processor", vWhere));
            variant.setChipset(blankToNull(v.getChipset()));
            variant.setGpuModel(blankToNull(v.getGpuModel()));
            variant.setSpecs(checkSpecs(v.getSpecs(), ElectronicCatalogSpecs.VARIANT_COLUMNS, vWhere));
            String source = v.getSource() != null ? v.getSource() : dto.getSource();
            variant.setSource(SeedValues.requireSource(source, vWhere));
            if (created) {
                entityManager.persist(variant);
            }
        }
        List<UUID> stale = existing.stream().map(ElectronicModelVariant::getId).filter(id -> !keep.contains(id)).toList();
        if (!stale.isEmpty()) {
            int removed = variantRepository.deleteStaleUnreferenced(model.getId(), SeedValues.uuidArray(keep));
            if (removed < stale.size()) {
                log.warn("{}: {} stale variants kept because listings point to them", where, stale.size() - removed);
            }
        }
        return variants.size();
    }

    // ── Checks ──────────────────────────────────────────────────────────

    private static Map<String, Object> checkSpecs(Map<String, Object> raw, Set<String> forbidden, String where) {
        Map<String, Object> specs = new LinkedHashMap<>();
        if (raw == null) {
            return specs;
        }
        for (Map.Entry<String, Object> e : raw.entrySet()) {
            String key = e.getKey();
            if (forbidden.contains(key)) {
                throw new IllegalArgumentException(where + ": spec '" + key + "' is a variant column, set it directly");
            }
            ElectronicCatalogSpecs.Kind kind = ElectronicCatalogSpecs.kindOf(key);
            if (kind == null) {
                throw new IllegalArgumentException(where + ": unknown spec key '" + key + "'");
            }
            if (e.getValue() == null) {
                continue;
            }
            try {
                Object value = ElectronicCatalogSpecs.convert(key, kind, e.getValue());
                specs.put(key, value instanceof Enum<?> en ? en.name() : value);
            } catch (IllegalArgumentException ex) {
                throw new IllegalArgumentException(where + ": " + ex.getMessage(), ex);
            }
        }
        return specs;
    }

    private static List<ElectronicModelColor> checkColors(List<ElectronicSeedModelDto.Color> raw, String where) {
        List<ElectronicModelColor> colors = new ArrayList<>();
        if (raw == null) {
            return colors;
        }
        Set<String> names = new HashSet<>();
        for (ElectronicSeedModelDto.Color c : raw) {
            if (c.getName() == null || c.getName().isBlank() || !names.add(c.getName().trim())) {
                throw new IllegalArgumentException(where + ": color names must be non-blank and unique");
            }
            Color color = SeedValues.optionalEnum(Color.class, c.getColor(), "color", where + " / " + c.getName());
            if (color == null) {
                throw new IllegalArgumentException(where + " / " + c.getName() + ": color is required");
            }
            colors.add(new ElectronicModelColor(c.getName().trim(), color));
        }
        return colors;
    }

    private static void requirePositive(Integer value, String field, String where) {
        if (value != null && value <= 0) {
            throw new IllegalArgumentException(where + ": " + field + " must be greater than 0");
        }
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
