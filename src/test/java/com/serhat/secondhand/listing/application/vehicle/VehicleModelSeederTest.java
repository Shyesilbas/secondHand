package com.serhat.secondhand.listing.application.vehicle;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.serhat.secondhand.listing.application.vehicle.dto.VehicleSeedModelDto;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.BodyType;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.CarBrand;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleGeneration;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleModel;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleTrim;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleType;
import com.serhat.secondhand.listing.domain.entity.enums.vehicle.VehicleVersion;
import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class VehicleModelSeederTest {

    private static final String GOLF = """
            {"name": "Golf", "supportedBodyTypes": ["HATCHBACK"], "generations": [
              {"name": "Golf (2012–2020, Mk7)", "trims": ["Comfortline", "Highline"], "versions": [
                {"name": "1.6 TDI 115", "fuelType": "DIESEL", "trims": ["Highline"]}]}]}
            """;

    /** Everything persisted so far; a new seeder loads its existing rows from here. */
    private final List<Object> database = new ArrayList<>();
    private final EntityManager entityManager = mock(EntityManager.class);
    private final CarBrand brand = new CarBrand();
    private final VehicleType type = new VehicleType();

    @BeforeEach
    void setUp() {
        brand.setId(UUID.randomUUID());
        brand.setName("VOLKSWAGEN");
        type.setId(UUID.randomUUID());
        type.setName("CAR");
        type.setBodyTypes(new ArrayList<>(List.of(BodyType.HATCHBACK)));
        doAnswer(inv -> database.add(inv.getArgument(0))).when(entityManager).persist(any());
        when(entityManager.createQuery(anyString(), any(Class.class))).thenAnswer(inv -> {
            Class<?> entity = inv.getArgument(1);
            TypedQuery<Object> query = mock(TypedQuery.class);
            when(query.getResultList()).thenReturn(database.stream().filter(entity::isInstance).toList());
            return query;
        });
    }

    @Test
    void seed_writesModelTree_andFillsFactsFromNames() throws Exception {
        VehicleModelSeeder.SeededIds seeded = seed(GOLF);

        VehicleGeneration generation = only(VehicleGeneration.class);
        assertThat(generation.getStartYear()).isEqualTo(2012);
        assertThat(generation.getEndYear()).isEqualTo(2020);
        VehicleVersion version = only(VehicleVersion.class);
        assertThat(version.getHorsePower()).isEqualTo(115);
        assertThat(version.getPowerKw()).isEqualTo(85);
        assertThat(version.getTrims()).extracting(VehicleTrim::getName).containsExactly("Highline");
        assertThat(seeded.models()).containsExactly(only(VehicleModel.class).getId());
        assertThat(seeded.versions()).containsExactly(version.getId());
        assertThat(seeded.trims()).hasSize(2);
    }

    @Test
    void seed_again_updatesTheSameRowsInsteadOfAddingNewOnes() throws Exception {
        seed(GOLF);
        List<Object> firstRun = List.copyOf(database);
        VehicleVersion version = only(VehicleVersion.class);
        version.setHorsePower(1);
        only(VehicleModel.class).setName("GOLF");

        VehicleModelSeeder.SeededIds seeded = seed(GOLF);

        assertThat(database).containsExactlyElementsOf(firstRun);
        assertThat(version.getHorsePower()).isEqualTo(115);
        assertThat(seeded.versions()).containsExactly(version.getId());
    }

    @Test
    void seed_keepsTheIdOfAnOlderVersionRow() throws Exception {
        seed(GOLF);
        UUID olderId = UUID.randomUUID();
        only(VehicleVersion.class).setId(olderId);

        seed(GOLF);

        assertThat(only(VehicleVersion.class).getId()).isEqualTo(olderId);
    }

    @Test
    void seed_rejectsBadEntries_namingFileAndModel() {
        assertThatThrownBy(() -> seed(GOLF.replace("HATCHBACK", "SEDAN")))
                .hasMessageContaining("golf.json / Golf").hasMessageContaining("not allowed for vehicle type CAR");
        assertThatThrownBy(() -> seed(GOLF.replace("[\"Highline\"]}]", "[\"Sport\"]}]")))
                .hasMessageContaining("names trim 'Sport'");
        assertThatThrownBy(() -> seed(GOLF.replace("\"DIESEL\"", "\"COAL\"")))
                .hasMessageContaining("unknown fuelType 'COAL'");
        assertThatThrownBy(() -> seed(GOLF.replace("\"name\": \"Golf\",", "\"name\": \"Golf\", \"brand\": \"AUDI\",")))
                .hasMessageContaining("Unrecognized field \"brand\"");
    }

    private VehicleModelSeeder.SeededIds seed(String json) throws Exception {
        VehicleModelSeeder seeder = new VehicleModelSeeder(entityManager);
        seeder.seed(brand, type, new ObjectMapper().readValue(json, VehicleSeedModelDto.class), "golf.json");
        return seeder.finish();
    }

    private <T> T only(Class<T> entity) {
        List<T> rows = database.stream().filter(entity::isInstance).map(entity::cast).toList();
        assertThat(rows).hasSize(1);
        return rows.get(0);
    }
}
