package com.serhat.secondhand.core.application;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Joins every module's {@link EnumSection} into the public dictionary of {@code GET /api/v1/enums/all}. */
@Service
@RequiredArgsConstructor
public class EnumCatalogService {

    private final List<EnumSection> sections;

    public Map<String, Object> getAllEnums() {
        Map<String, Object> all = new LinkedHashMap<>();
        for (EnumSection section : sections) {
            section.entries().forEach((key, value) -> {
                if (all.containsKey(key)) {
                    throw new IllegalStateException("Enum section key '" + key + "' is published twice");
                }
                all.put(key, value);
            });
        }
        return all;
    }
}
