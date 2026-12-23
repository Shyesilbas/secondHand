package com.serhat.secondhand.listing.application.vehicle;

import com.serhat.secondhand.core.seed.SeedKeyNormalizer;
import com.serhat.secondhand.core.seed.SeedValues;
import com.serhat.secondhand.listing.application.vehicle.dto.VehicleGenerationDto;
import com.serhat.secondhand.listing.application.vehicle.dto.VehicleSeedModelDto;
import com.serhat.secondhand.listing.application.vehicle.dto.VehicleVersionDto;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.BodyType;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.CarBrand;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.Doors;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.Drivetrain;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.FuelType;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.GearType;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.SeatCount;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleGeneration;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleModel;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleTrim;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleType;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleVersion;
import jakarta.persistence.EntityManager;

import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;

/**
 * Upserts models with their generations, trims and versions; one instance per seed run. The existing
 * catalog is loaded once up front and matched in memory by name (case-insensitive), because a query per row would
 * flush everything seeded so far each time. New rows get ids derived from their names, so ids are the same in
 * every environment.
 */
class VehicleModelSeeder {

    /** Rows this run wrote; {@link VehicleCatalogPruner} treats every other row as stale. */
    record SeededIds(Set<UUID> models, Set<UUID> generations, Set<UUID> trims, Set<UUID> versions) {
    }

    private final EntityManager entityManager;
    private final Map<String, VehicleModel> models = new HashMap<>();
    private final Map<String, VehicleGeneration> generations = new HashMap<>();
    private final Map<String, VehicleTrim> trims = new HashMap<>();
    private final Map<UUID, VehicleVersion> versionsById = new HashMap<>();
    private final Map<String, VehicleVersion> versionsByName = new HashMap<>();
    private final SeededIds seeded = new SeededIds(new HashSet<>(), new HashSet<>(), new HashSet<>(), new HashSet<>());

    VehicleModelSeeder(EntityManager entityManager) {
        this.entityManager = entityManager;
        load("SELECT m FROM VehicleModel m LEFT JOIN FETCH m.supportedBodyTypes", VehicleModel.class).stream()
                .filter(m -> m.getType() != null)
                .forEach(m -> models.putIfAbsent(modelKey(m.getBrand(), m.getType(), m.getName()), m));
        index(generations, load("SELECT g FROM VehicleGeneration g", VehicleGeneration.class),
                g -> childKey(g.getModel().getId(), g.getName()));
        index(trims, load("SELECT t FROM VehicleTrim t", VehicleTrim.class),
                t -> childKey(t.getGeneration().getId(), t.getName()));
        List<VehicleVersion> versions = load("SELECT v FROM VehicleVersion v LEFT JOIN FETCH v.trims", VehicleVersion.class);
        versions.forEach(v -> versionsById.put(v.getId(), v));
        index(versionsByName, versions, v -> versionKey(v.getGeneration().getId(), v.getName(), v.getFuelType()));
    }

    /** Writes everything to the database; JDBC statements see the rows only afterwards. */
    SeededIds finish() {
        entityManager.flush();
        return seeded;
    }

    void seed(CarBrand brand, VehicleType type, VehicleSeedModelDto dto, String file) {
        String where = file + " / " + dto.getName();
        SeedValues.requireText(dto.getName(), "model name", file);

        String idPath = brand.getName() + ":" + type.getName() + ":" + SeedKeyNormalizer.toKey(dto.getName());
        String key = modelKey(brand, type, dto.getName());
        VehicleModel model = models.get(key);
        boolean created = model == null;
        if (created) {
            model = new VehicleModel();
            model.setId(SeedValues.stableId("vehicle-model:" + idPath));
            model.setBrand(brand);
            model.setType(type);
            model.setName(dto.getName());
            models.put(key, model);
        }
        if (dto.getSupportedBodyTypes() != null) {
            Set<BodyType> bodyTypes = EnumSet.noneOf(BodyType.class);
            for (String raw : dto.getSupportedBodyTypes()) {
                BodyType bodyType = SeedValues.requiredEnum(BodyType.class, raw, "body type", where);
                requireBodyTypeOfType(type, bodyType, where);
                bodyTypes.add(bodyType);
            }
            if (!model.getSupportedBodyTypes().equals(bodyTypes)) {
                model.getSupportedBodyTypes().clear();
                model.getSupportedBodyTypes().addAll(bodyTypes);
            }
        }
        if (created) {
            entityManager.persist(model);
        }
        seeded.models().add(model.getId());
        for (VehicleGenerationDto generation : orEmpty(dto.getGenerations())) {
            seedGeneration(model, idPath, generation, where);
        }
    }

    private void seedGeneration(VehicleModel model, String modelIdPath, VehicleGenerationDto dto, String modelWhere) {
        SeedValues.requireText(dto.getName(), "generation name", modelWhere);
        String where = modelWhere + " / " + dto.getName();
        String idPath = modelIdPath + ":" + SeedKeyNormalizer.toKey(dto.getName());
        String key = childKey(model.getId(), dto.getName());
        VehicleGeneration generation = generations.get(key);
        boolean created = generation == null;
        if (created) {
            generation = new VehicleGeneration();
            generation.setId(SeedValues.stableId("vehicle-generation:" + idPath));
            generation.setName(dto.getName());
            generation.setModel(model);
            generations.put(key, generation);
        }
        if (dto.getStartYear() != null) {
            generation.setStartYear(dto.getStartYear());
            generation.setEndYear(dto.getEndYear());
        } else {
            VehicleNameParser.Years years = VehicleNameParser.years(dto.getName());
            generation.setStartYear(years.start());
            generation.setEndYear(years.start() != null ? years.end() : dto.getEndYear());
        }
        generation.setBodyType(SeedValues.optionalEnum(BodyType.class, dto.getBodyType(), "bodyType", where));
        if (generation.getBodyType() != null) {
            requireBodyTypeOfType(model.getType(), generation.getBodyType(), where);
        }
        generation.setDoors(SeedValues.optionalEnum(Doors.class, dto.getDoors(), "doors", where));
        generation.setSeatCount(SeedValues.optionalEnum(SeatCount.class, dto.getSeatCount(), "seatCount", where));
        generation.setFacelift(Boolean.TRUE.equals(dto.getFacelift()));
        if (created) {
            entityManager.persist(generation);
        }
        seeded.generations().add(generation.getId());

        Map<String, VehicleTrim> trimsByName = seedTrims(generation, idPath, dto.getTrims());
        for (VehicleVersionDto version : orEmpty(dto.getVersions())) {
            seedVersion(generation, idPath, version, trimsByName, where);
        }
    }

    private Map<String, VehicleTrim> seedTrims(VehicleGeneration generation, String idPath, List<String> names) {
        Map<String, VehicleTrim> trimsByName = new HashMap<>();
        for (String name : orEmpty(names)) {
            if (name == null || name.isBlank()) {
                continue;
            }
            VehicleTrim trim = trims.computeIfAbsent(childKey(generation.getId(), name), k -> {
                VehicleTrim row = new VehicleTrim();
                row.setId(SeedValues.stableId("vehicle-trim:" + idPath + ":" + SeedKeyNormalizer.toKey(name)));
                row.setName(name);
                row.setGeneration(generation);
                entityManager.persist(row);
                return row;
            });
            seeded.trims().add(trim.getId());
            trimsByName.put(SeedKeyNormalizer.toKey(name), trim);
        }
        return trimsByName;
    }

    /**
     * Upserts one version, matched by derived id first and then by name + fuel (rows older than the derived ids keep
     * theirs). The {@code vehicle-engine:} id prefix is historical; changing it would re-create every version.
     */
    private void seedVersion(VehicleGeneration generation, String generationIdPath, VehicleVersionDto dto,
                             Map<String, VehicleTrim> trimsByName, String generationWhere) {
        SeedValues.requireText(dto.getName(), "version name", generationWhere);
        String where = generationWhere + " / " + dto.getName();
        FuelType fuelType = SeedValues.requiredEnum(FuelType.class, dto.getFuelType(), "fuelType", where);
        VehicleNameParser.EngineSpecs parsed = VehicleNameParser.engineSpecs(dto.getName());
        Integer horsePower = dto.getHorsePower() != null ? dto.getHorsePower() : parsed.horsePower();
        Integer capacity = dto.getEngineCapacity() != null ? dto.getEngineCapacity() : parsed.capacity();

        UUID id = SeedValues.stableId("vehicle-engine:" + generationIdPath + ":" + SeedKeyNormalizer.toKey(dto.getName())
                + ":" + SeedKeyNormalizer.toKey(dto.getFuelType()));
        String nameKey = versionKey(generation.getId(), dto.getName(), fuelType);
        VehicleVersion version = versionsById.containsKey(id) ? versionsById.get(id) : versionsByName.get(nameKey);
        boolean created = version == null;
        if (created) {
            version = new VehicleVersion();
            version.setId(id);
            versionsById.put(id, version);
            versionsByName.put(nameKey, version);
        }
        if (!seeded.versions().add(version.getId())) {
            throw new IllegalArgumentException(where + ": duplicate version (" + fuelType + ")");
        }
        version.setGeneration(generation);
        version.setName(dto.getName());
        version.setFuelType(fuelType);
        version.setEngineCapacity(capacity);
        version.setHorsePower(horsePower);
        version.setPowerKw(dto.getPowerKw() != null ? dto.getPowerKw()
                : (horsePower != null ? (int) Math.round(horsePower * 0.7355) : null));
        version.setTorqueNm(dto.getTorqueNm());
        version.setGearbox(SeedValues.optionalEnum(GearType.class, dto.getGearbox(), "gearbox", where));
        version.setGearCount(dto.getGearCount());
        version.setDrivetrain(SeedValues.optionalEnum(Drivetrain.class, dto.getDrivetrain(), "drivetrain", where));
        version.setStartYear(dto.getStartYear());
        version.setEndYear(dto.getEndYear());
        version.setListPriceTry(dto.getListPriceTry());
        version.setSource(SeedValues.requireSource(
                dto.getSource() == null ? SeedValues.SOURCE_DRAFT : dto.getSource(), where));
        version.setSpecs(dto.getSpecs() != null ? new LinkedHashMap<>(dto.getSpecs()) : new LinkedHashMap<>());

        Set<VehicleTrim> versionTrims = new LinkedHashSet<>();
        for (String trimName : orEmpty(dto.getTrims())) {
            VehicleTrim trim = trimsByName.get(SeedKeyNormalizer.toKey(trimName));
            if (trim == null) {
                throw new IllegalArgumentException(where + ": names trim '" + trimName + "', which the generation does not list");
            }
            versionTrims.add(trim);
        }
        if (!version.getTrims().equals(versionTrims)) {
            version.getTrims().clear();
            version.getTrims().addAll(versionTrims);
        }
        if (created) {
            entityManager.persist(version);
        }
    }

    private static void requireBodyTypeOfType(VehicleType type, BodyType bodyType, String where) {
        if (!type.getBodyTypes().contains(bodyType)) {
            throw new IllegalArgumentException(where + ": body type " + bodyType + " is not allowed for vehicle type "
                    + type.getName() + " (types.json bodyTypes: " + type.getBodyTypes() + ")");
        }
    }

    private <T> List<T> load(String jpql, Class<T> type) {
        return entityManager.createQuery(jpql, type).getResultList();
    }

    private static <T> void index(Map<String, T> target, List<T> rows, Function<T, String> key) {
        rows.forEach(row -> target.putIfAbsent(key.apply(row), row));
    }

    private static String modelKey(CarBrand brand, VehicleType type, String name) {
        return brand.getId() + ":" + type.getId() + ":" + SeedValues.upper(name);
    }

    private static String childKey(UUID parentId, String name) {
        return parentId + ":" + SeedValues.upper(name);
    }

    private static String versionKey(UUID generationId, String name, FuelType fuelType) {
        return childKey(generationId, name) + ":" + fuelType;
    }

    private static <T> List<T> orEmpty(List<T> list) {
        return list == null ? List.of() : list;
    }
}
