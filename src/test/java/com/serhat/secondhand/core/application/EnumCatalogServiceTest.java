package com.serhat.secondhand.core.application;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class EnumCatalogServiceTest {

    @Test
    void joinsTheEntriesOfEveryModule() {
        EnumCatalogService service = new EnumCatalogService(List.of(
                () -> Map.of("orderStatuses", List.of("PENDING")),
                () -> Map.of("genders", List.of("MALE"), "colors", List.of("RED"))));

        assertThat(service.getAllEnums()).containsOnlyKeys("orderStatuses", "genders", "colors");
    }

    @Test
    void rejectsAKeyPublishedByTwoModules() {
        EnumCatalogService service = new EnumCatalogService(List.of(
                () -> Map.of("genders", List.of("MALE")),
                () -> Map.of("genders", List.of("FEMALE"))));

        assertThatThrownBy(service::getAllEnums)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("genders");
    }
}
