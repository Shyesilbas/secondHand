package com.serhat.secondhand.listing.application.vehicle;

import com.serhat.secondhand.core.seed.CatalogLegacyPruner;
import com.serhat.secondhand.core.seed.SeedValues;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleType;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/**
 * Cleans the vehicle catalog after a seed: versions, trims, generations, models, brands and types that left the
 * files are deleted,
 * and listings on a model that moved to another type are moved with it. Whatever a listing still points at stays.
 * Works on the flushed database, so it runs after {@link VehicleModelSeeder#finish()}.
 */
@Slf4j
@Component
@RequiredArgsConstructor
class VehicleCatalogPruner {

    private final JdbcTemplate jdbcTemplate;
    private final CatalogLegacyPruner legacyPruner;

    void prune(Map<String, VehicleType> types, Collection<String> brandKeys, VehicleModelSeeder.SeededIds seeded) {
        String models = SeedValues.uuidArray(seeded.models());
        pruneStaleVersions(seeded);
        pruneStaleTrims(seeded);
        pruneStaleGenerations(models, seeded);
        relinkListingsOfUnseededModels(types.values(), models);
        pruneStaleModels(models);
        pruneStaleBrands(brandKeys);
        legacyPruner.prune("vehicle_types", types.keySet());
    }

    /**
     * Versions of a seeded generation that left the file: a renamed version or a changed fuel type gets a new id,
     * and the old row would otherwise stay in the form's list next to the new one.
     */
    private void pruneStaleVersions(VehicleModelSeeder.SeededIds seeded) {
        String generations = SeedValues.uuidArray(seeded.generations());
        String versions = SeedValues.uuidArray(seeded.versions());
        int deleted = jdbcTemplate.update("""
                DELETE FROM vehicle_versions vv WHERE vv.vehicle_generation_id IN (SELECT unnest(CAST(? AS uuid[])))
                  AND vv.id NOT IN (SELECT unnest(CAST(? AS uuid[])))
                  AND NOT EXISTS (SELECT 1 FROM vehicle_listings v WHERE v.vehicle_version_id = vv.id)
                """, generations, versions);
        if (deleted > 0) {
            log.info("Pruned {} stale vehicle version(s)", deleted);
        }
    }

    /** Trims of a seeded generation that left the file (a renamed trim gets a new id). */
    private void pruneStaleTrims(VehicleModelSeeder.SeededIds seeded) {
        int deleted = jdbcTemplate.update("""
                DELETE FROM vehicle_trims t WHERE t.vehicle_generation_id IN (SELECT unnest(CAST(? AS uuid[])))
                  AND t.id NOT IN (SELECT unnest(CAST(? AS uuid[])))
                  AND NOT EXISTS (SELECT 1 FROM vehicle_listings v WHERE v.vehicle_trim_id = t.id)
                """, SeedValues.uuidArray(seeded.generations()), SeedValues.uuidArray(seeded.trims()));
        if (deleted > 0) {
            log.info("Pruned {} stale vehicle trim(s)", deleted);
        }
    }

    /** Generations of a seeded model that left the file; their versions and trims go with them (cascade). */
    private void pruneStaleGenerations(String seededModels, VehicleModelSeeder.SeededIds seeded) {
        int deleted = jdbcTemplate.update("""
                DELETE FROM vehicle_generations g WHERE g.vehicle_model_id IN (SELECT unnest(CAST(? AS uuid[])))
                  AND g.id NOT IN (SELECT unnest(CAST(? AS uuid[])))
                  AND NOT EXISTS (SELECT 1 FROM vehicle_listings v WHERE v.vehicle_generation_id = g.id)
                """, seededModels, SeedValues.uuidArray(seeded.generations()));
        if (deleted > 0) {
            log.info("Pruned {} stale vehicle generation(s)", deleted);
        }
    }

    /** Models this run did not seed, together with their generations, versions and trims. */
    private void pruneStaleModels(String seededModels) {
        String staleModels = "SELECT m.id FROM vehicle_models m WHERE m.id NOT IN (SELECT unnest(CAST(? AS uuid[])))"
                + " AND NOT EXISTS (SELECT 1 FROM vehicle_listings v WHERE v.vehicle_model_id = m.id)"
                + " AND NOT EXISTS (SELECT 1 FROM vehicle_listings v JOIN vehicle_generations g ON g.id = v.vehicle_generation_id"
                + "                 WHERE g.vehicle_model_id = m.id)";
        String staleGenerations = "SELECT id FROM vehicle_generations WHERE vehicle_model_id IN (" + staleModels + ")";
        jdbcTemplate.update("DELETE FROM vehicle_versions WHERE vehicle_generation_id IN (" + staleGenerations + ")", seededModels);
        jdbcTemplate.update("DELETE FROM vehicle_trims WHERE vehicle_generation_id IN (" + staleGenerations + ")", seededModels);
        jdbcTemplate.update("DELETE FROM vehicle_model_body_types WHERE vehicle_model_id IN (" + staleModels + ")", seededModels);
        jdbcTemplate.update("DELETE FROM vehicle_generations WHERE vehicle_model_id IN (" + staleModels + ")", seededModels);
        int models = jdbcTemplate.update("DELETE FROM vehicle_models WHERE id IN (" + staleModels + ")", seededModels);
        if (models > 0) {
            log.info("Pruned {} stale vehicle model(s)", models);
        }
    }

    private void pruneStaleBrands(Collection<String> brandKeys) {
        int brands = jdbcTemplate.update("""
                DELETE FROM car_brands b WHERE NOT (UPPER(b.name) = ANY(string_to_array(?, ',')))
                  AND NOT EXISTS (SELECT 1 FROM vehicle_models m WHERE m.car_brand_id = b.id)
                  AND NOT EXISTS (SELECT 1 FROM vehicle_listings v WHERE v.car_brand_id = b.id)
                """, String.join(",", brandKeys));
        if (brands > 0) {
            log.info("Pruned {} stale vehicle brand(s)", brands);
        }
    }

    /**
     * Moves listings whose model left the seed files (e.g. a van moved from CAR to COMMERCIAL) onto the
     * seeded model with the same brand and name. Generation, trim and version are matched by name
     * (version also by fuel); what has no match is cleared, as is a body type the new type does not allow.
     * A listing without exactly one matching model stays where it is, and its model is kept.
     */
    private void relinkListingsOfUnseededModels(Collection<VehicleType> types, String seededModels) {
        List<Map<String, Object>> listings = jdbcTemplate.queryForList(
                "SELECT v.id, v.vehicle_model_id, m.car_brand_id, m.name AS model_name, g.name AS generation_name,"
                        + " vv.name AS version_name, vv.fuel_type AS version_fuel, t.name AS trim_name, v.body_type"
                        + " FROM vehicle_listings v JOIN vehicle_models m ON m.id = v.vehicle_model_id"
                        + " LEFT JOIN vehicle_generations g ON g.id = v.vehicle_generation_id"
                        + " LEFT JOIN vehicle_versions vv ON vv.id = v.vehicle_version_id"
                        + " LEFT JOIN vehicle_trims t ON t.id = v.vehicle_trim_id"
                        + " WHERE v.vehicle_model_id NOT IN (SELECT unnest(CAST(? AS uuid[])))", seededModels);
        Map<UUID, VehicleType> typesById = new HashMap<>();
        types.forEach(t -> typesById.put(t.getId(), t));

        for (Map<String, Object> row : listings) {
            List<Map<String, Object>> targets = jdbcTemplate.queryForList(
                    "SELECT id, vehicle_type_id FROM vehicle_models WHERE car_brand_id = ? AND LOWER(name) = LOWER(?)"
                            + " AND id IN (SELECT unnest(CAST(? AS uuid[])))",
                    row.get("car_brand_id"), row.get("model_name"), seededModels);
            if (targets.size() != 1) {
                log.warn("Listing {} stays on model {} ({}), which left the seed files: {} same-name seeded model(s)",
                        row.get("id"), row.get("vehicle_model_id"), row.get("model_name"), targets.size());
                continue;
            }
            UUID modelId = (UUID) targets.get(0).get("id");
            VehicleType type = typesById.get((UUID) targets.get(0).get("vehicle_type_id"));
            UUID generationId = singleId("SELECT id FROM vehicle_generations WHERE vehicle_model_id = ? AND LOWER(name) = LOWER(?)",
                    modelId, row.get("generation_name"));
            UUID versionId = generationId == null ? null : singleId(
                    "SELECT id FROM vehicle_versions WHERE vehicle_generation_id = ? AND LOWER(name) = LOWER(?)"
                            + " AND COALESCE(fuel_type, '') = ?", generationId, row.get("version_name"),
                    Objects.toString(row.get("version_fuel"), ""));
            UUID trimId = generationId == null ? null : singleId(
                    "SELECT id FROM vehicle_trims WHERE vehicle_generation_id = ? AND LOWER(name) = LOWER(?)",
                    generationId, row.get("trim_name"));
            String bodyType = (String) row.get("body_type");
            boolean bodyAllowed = type != null && type.getBodyTypes().stream().anyMatch(b -> b.name().equals(row.get("body_type")));
            if (bodyType != null && !bodyAllowed) {
                log.warn("Listing {}: body type {} is not allowed for {}; cleared", row.get("id"), bodyType,
                        type == null ? "?" : type.getName());
                bodyType = null;
            }
            jdbcTemplate.update("UPDATE vehicle_listings SET vehicle_type_id = ?, vehicle_model_id = ?,"
                            + " vehicle_generation_id = ?, vehicle_version_id = ?, vehicle_trim_id = ?,"
                            + " body_type = ? WHERE id = ?",
                    targets.get(0).get("vehicle_type_id"), modelId, generationId, versionId, trimId, bodyType,
                    row.get("id"));
            log.info("Listing {} moved from model {} to {} ({}); generation {}, version {}, trim {}", row.get("id"),
                    row.get("vehicle_model_id"), modelId, type == null ? "?" : type.getName(),
                    generationId != null ? "kept" : "cleared", versionId != null ? "kept" : "cleared",
                    trimId != null ? "kept" : "cleared");
        }
    }

    private UUID singleId(String sql, Object... args) {
        if (Arrays.stream(args).anyMatch(Objects::isNull)) {
            return null;
        }
        List<UUID> ids = jdbcTemplate.queryForList(sql, UUID.class, args);
        return ids.size() == 1 ? ids.get(0) : null;
    }
}
