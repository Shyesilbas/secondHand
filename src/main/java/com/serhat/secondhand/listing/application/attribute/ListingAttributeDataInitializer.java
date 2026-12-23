package com.serhat.secondhand.listing.application.attribute;

import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.core.seed.SeedGroup;
import com.serhat.secondhand.core.seed.SeedJsonReader;
import com.serhat.secondhand.core.seed.SeedTask;
import com.serhat.secondhand.core.seed.SeedValues;
import com.serhat.secondhand.listing.domain.entity.attribute.AttributeDataType;
import com.serhat.secondhand.listing.domain.entity.attribute.AttributeLevel;
import com.serhat.secondhand.listing.domain.entity.attribute.ListingAttributeDefinition;
import com.serhat.secondhand.listing.domain.entity.attribute.ListingAttributeOption;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.listing.domain.repository.attribute.ListingAttributeDefinitionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Seeds {@code listing_attribute_definitions} from {@code data/attributes/*.json} (seed key {@code attributes}).
 * A definition shared by several scopes is written once in the file and stored as one row per scope.
 * Ids are derived from listing type + scope + key, so reruns update in place; definitions of a listing type that
 * are no longer in its file are removed.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class ListingAttributeDataInitializer implements SeedTask {

    private static final String FILES = "classpath:data/attributes/*.json";

    private final ListingAttributeDefinitionRepository definitionRepository;
    private final SeedJsonReader json;

    @Override
    public String key() {
        return "attributes";
    }

    @Override
    public SeedGroup group() {
        return SeedGroup.LISTING_CATALOG;
    }

    @Override
    public Result<Void> run() {
        for (Resource resource : definitionFiles()) {
            seedFile(json.read(resource, ListingAttributeSeedFileDto.class), resource.getFilename());
        }
        return Result.success();
    }

    private static Resource[] definitionFiles() {
        Resource[] resources;
        try {
            resources = new PathMatchingResourcePatternResolver().getResources(FILES);
        } catch (IOException e) {
            throw new IllegalStateException("Cannot list attribute definition files under " + FILES, e);
        }
        if (resources.length == 0) {
            throw new IllegalStateException("No attribute definition files found under " + FILES);
        }
        return resources;
    }

    private void seedFile(ListingAttributeSeedFileDto file, String fileName) {
        ListingType listingType = SeedValues.requiredEnum(ListingType.class, file.getListingType(), "listingType", fileName);
        List<ListingAttributeSeedFileDto.Definition> definitions =
                file.getDefinitions() != null ? file.getDefinitions() : List.of();

        Map<UUID, ListingAttributeDefinition> existing = new HashMap<>();
        definitionRepository.findByListingType(listingType).forEach(d -> existing.put(d.getId(), d));

        Set<UUID> keep = new HashSet<>();
        int order = 0;
        for (ListingAttributeSeedFileDto.Definition dto : definitions) {
            String where = fileName + " / " + dto.getKey();
            if (dto.getKey() == null || !dto.getKey().matches("[a-z][A-Za-z0-9]{0,99}")) {
                throw new IllegalArgumentException("Attribute key must be camelCase: " + where);
            }
            if (dto.getLabel() == null || dto.getLabel().isBlank()) {
                throw new IllegalArgumentException("Attribute label is missing: " + where);
            }
            AttributeDataType dataType = SeedValues.requiredEnum(AttributeDataType.class, dto.getDataType(), "dataType", where);
            AttributeLevel level = SeedValues.requiredEnum(AttributeLevel.class, dto.getLevel(), "level", where);
            String source = SeedValues.requireSource(
                    dto.getSource() == null ? SeedValues.SOURCE_DRAFT : dto.getSource(), where);
            boolean needsOptions = dataType == AttributeDataType.ENUM
                    || dataType == AttributeDataType.MULTI_ENUM
                    || dataType == AttributeDataType.ENUM_MAP;
            if (needsOptions && (dto.getOptions() == null || dto.getOptions().isEmpty())) {
                throw new IllegalArgumentException("Options are required for " + dataType + ": " + where);
            }
            if (dataType == AttributeDataType.ENUM_MAP && (dto.getKeys() == null || dto.getKeys().isEmpty())) {
                throw new IllegalArgumentException("Keys are required for ENUM_MAP: " + where);
            }

            for (String scope : scopes(dto, where)) {
                UUID id = SeedValues.stableId("listing-attribute:" + listingType.name() + ":" + scope + ":" + dto.getKey());
                if (!keep.add(id)) {
                    throw new IllegalArgumentException("Duplicate attribute for the same scope: " + where);
                }
                ListingAttributeDefinition def = existing.get(id);
                if (def == null) {
                    def = new ListingAttributeDefinition();
                    def.setId(id);
                }
                def.setListingType(listingType);
                def.setScopeKey(scope);
                def.setAttrKey(dto.getKey());
                def.setLabel(dto.getLabel().trim());
                def.setUnit(dto.getUnit());
                def.setDataType(dataType);
                def.setLevel(level);
                def.setMinValue(dto.getMin());
                def.setMaxValue(dto.getMax());
                def.setRequired(dto.isRequired());
                def.setFilterable(dto.isFilterable());
                def.setSortOrder(order++);
                def.setSource(source);
                syncOptions(def, ListingAttributeOption.GROUP_VALUE, dto.getOptions(), where);
                syncOptions(def, ListingAttributeOption.GROUP_KEY, dto.getKeys(), where);
                definitionRepository.save(def);
            }
        }

        List<ListingAttributeDefinition> stale = existing.values().stream()
                .filter(d -> !keep.contains(d.getId()))
                .toList();
        definitionRepository.deleteAll(stale);
        log.info("Seeded {} attribute definition(s) for {}, removed {}", keep.size(), listingType, stale.size());
    }

    private static List<String> scopes(ListingAttributeSeedFileDto.Definition dto, String where) {
        if (dto.getScopes() == null) {
            return List.of(ListingAttributeDefinition.ALL_SCOPES);
        }
        if (dto.getScopes().isEmpty()) {
            throw new IllegalArgumentException("Leave scopes out to mean every scope, do not send an empty list: " + where);
        }
        return dto.getScopes().stream()
                .map(scope -> SeedValues.requireText(scope, "scope", where).toUpperCase(Locale.ROOT))
                .toList();
    }

    /** Updates options in place by id: delete + reinsert of the same id would break the unique key within one flush. */
    private void syncOptions(ListingAttributeDefinition def, String group,
                             List<ListingAttributeSeedFileDto.Option> options, String where) {
        List<ListingAttributeSeedFileDto.Option> wanted = options != null ? options : List.of();
        Map<UUID, ListingAttributeOption> current = new HashMap<>();
        def.getOptions().stream()
                .filter(o -> group.equals(o.getOptionGroup()))
                .forEach(o -> current.put(o.getId(), o));

        Set<UUID> keep = new HashSet<>();
        int order = 0;
        for (ListingAttributeSeedFileDto.Option dto : wanted) {
            if (dto.getValue() == null || dto.getValue().isBlank() || dto.getLabel() == null || dto.getLabel().isBlank()) {
                throw new IllegalArgumentException("Option value and label are required: " + where);
            }
            UUID id = SeedValues.stableId("listing-attribute-option:" + def.getId() + ":" + group + ":" + dto.getValue());
            if (!keep.add(id)) {
                throw new IllegalArgumentException("Duplicate option '" + dto.getValue() + "': " + where);
            }
            ListingAttributeOption option = current.get(id);
            if (option == null) {
                option = new ListingAttributeOption();
                option.setId(id);
                option.setDefinition(def);
                option.setOptionGroup(group);
                option.setValue(dto.getValue());
                def.getOptions().add(option);
            }
            option.setLabel(dto.getLabel().trim());
            option.setSortOrder(order++);
        }
        def.getOptions().removeIf(o -> group.equals(o.getOptionGroup()) && !keep.contains(o.getId()));
    }
}
