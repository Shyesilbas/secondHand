package com.serhat.secondhand.listing.application.catalog;

import com.serhat.secondhand.listing.domain.repository.sports.SportConditionRepository;
import com.serhat.secondhand.listing.domain.repository.sports.SportDisciplineRepository;
import com.serhat.secondhand.listing.domain.repository.sports.SportEquipmentTypeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/** Sport disciplines, equipment types and conditions. */
@Component
@Order(6)
@RequiredArgsConstructor
class SportsCatalogSection implements CatalogSection {

    private final SportDisciplineRepository sportDisciplineRepository;
    private final SportEquipmentTypeRepository sportEquipmentTypeRepository;
    private final SportConditionRepository sportConditionRepository;

    @Override
    public Map<String, Object> rows() {
        Map<String, Object> rows = new LinkedHashMap<>();
        rows.put("sportDisciplines", buildSportDisciplines());
        rows.put("sportEquipmentTypes", buildSportEquipmentTypes());
        rows.put("sportConditions", buildSportConditions());
        return rows;
    }

    private List<Map<String, Object>> buildSportDisciplines() {
        return CatalogRows.simple(sportDisciplineRepository.findAll(),
                t -> t.getId(), t -> t.getName(), t -> t.getLabel());
    }

    private List<Map<String, Object>> buildSportEquipmentTypes() {
        List<Map<String, Object>> raw = sportEquipmentTypeRepository.findAll().stream()
                .sorted(Comparator.comparing(t -> Optional.ofNullable(t.getLabel()).orElse(""), String.CASE_INSENSITIVE_ORDER))
                .map(v -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("id", v.getId());
                    map.put("name", v.getName());
                    map.put("label", Optional.ofNullable(v.getLabel()).filter(l -> !l.isBlank()).orElse(v.getName()));
                    map.put("disciplineId", v.getDiscipline() != null ? v.getDiscipline().getId() : null);
                    return map;
                })
                .collect(Collectors.toCollection(ArrayList::new));
        return CatalogRows.uniqueByName(raw);
    }

    private List<Map<String, Object>> buildSportConditions() {
        return CatalogRows.simple(sportConditionRepository.findAll(),
                t -> t.getId(), t -> t.getName(), t -> t.getLabel());
    }
}
