package com.serhat.secondhand.listing.application.seed;

import com.serhat.secondhand.core.seed.SeedValues;
import com.serhat.secondhand.listing.domain.entity.enums.common.SeedableLookup;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Upserts key/label catalog tables. The table is read once; a row is matched by name (case-insensitive), then by
 * id, and always ends up with the file's key as its name and the file's label. Rows the file no longer names stay
 * for {@code CatalogLegacyPruner}. Runs in the seed's transaction and flushes, so JDBC statements that follow see
 * the rows.
 */
@Component
@RequiredArgsConstructor
public class LookupSeeder {

    private final EntityManager entityManager;

    /** @return the seeded rows by key, in file order */
    public <T extends SeedableLookup> Map<String, T> upsert(Class<T> type, Supplier<T> factory, List<LookupRow<T>> rows) {
        if (rows.isEmpty()) {
            throw new IllegalStateException("Seed lists no " + type.getSimpleName() + " rows");
        }
        requireUnique(type, rows);
        Map<UUID, T> byId = new HashMap<>();
        Map<String, T> byName = new HashMap<>();
        for (T row : findAll(type)) {
            byId.put(row.getId(), row);
            byName.put(SeedValues.upper(row.getName()), row);
        }

        Map<String, T> seeded = new LinkedHashMap<>();
        for (LookupRow<T> row : rows) {
            T entity = byName.get(row.key());
            if (entity == null) {
                entity = byId.get(row.id());
            }
            boolean created = entity == null;
            if (created) {
                entity = factory.get();
                entity.setId(row.id());
            }
            entity.setName(row.key());
            entity.setLabel(SeedValues.requireText(row.label(), "label", type.getSimpleName() + " " + row.key()));
            row.details().accept(entity);
            if (created) {
                entityManager.persist(entity);
            }
            seeded.put(row.key(), entity);
        }
        entityManager.flush();
        return seeded;
    }

    /**
     * For files that fix the id of each row: a name belongs to the row with the file's id, so any other row that
     * holds one of the file's keys is parked under {@code LEGACY_<id>} first (names are unique). Call before
     * {@link #upsert}; a parked row that the file still has gets its own key back there.
     */
    public <T extends SeedableLookup> void freeNames(Class<T> type, List<LookupRow<T>> rows) {
        Map<String, UUID> idByKey = new HashMap<>();
        rows.forEach(row -> idByKey.put(row.key(), row.id()));
        for (T row : findAll(type)) {
            UUID owner = idByKey.get(SeedValues.upper(row.getName()));
            if (owner != null && !owner.equals(row.getId())) {
                row.setName("LEGACY_" + row.getId());
            }
        }
        entityManager.flush();
    }

    private <T> List<T> findAll(Class<T> type) {
        return entityManager.createQuery("SELECT e FROM " + type.getSimpleName() + " e", type).getResultList();
    }

    private static <T> void requireUnique(Class<T> type, List<LookupRow<T>> rows) {
        Set<String> keys = new HashSet<>();
        Set<UUID> ids = new HashSet<>();
        for (LookupRow<T> row : rows) {
            if (row.key().isBlank() || !keys.add(row.key()) || !ids.add(row.id())) {
                throw new IllegalStateException("Seed has a missing or duplicate " + type.getSimpleName() + " key: '" + row.key() + "'");
            }
        }
    }
}
