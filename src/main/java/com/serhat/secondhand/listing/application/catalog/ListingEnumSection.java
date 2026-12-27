package com.serhat.secondhand.listing.application.catalog;

import com.serhat.secondhand.core.application.EnumSection;
import com.serhat.secondhand.core.util.EnumOptions;
import com.serhat.secondhand.listing.application.common.ListingFeePaymentService;
import com.serhat.secondhand.listing.domain.entity.enums.base.Currency;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingStatus;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.listing.domain.entity.enums.common.Color;
import com.serhat.secondhand.listing.util.DiscountEligibility;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** Listing part of the enum dictionary: common listing enums, the listing fee and every category's catalog. */
@Component
@RequiredArgsConstructor
class ListingEnumSection implements EnumSection {

    private final CatalogBundleService catalogBundleService;
    private final List<CatalogSection> catalogSections;
    private final ListingFeePaymentService listingFeePaymentService;

    @Override
    public Map<String, Object> entries() {
        Map<String, Object> entries = new LinkedHashMap<>();
        entries.put("listingTypes", listingTypes());
        entries.put("listingStatuses", EnumOptions.of(ListingStatus.values(), ListingStatus::getLabel));
        entries.put("currencies", currencies());
        entries.put("colors", EnumOptions.of(Color.values(), Color::getLabel));
        entries.put("listingFeeConfig", listingFeeConfig());
        catalogSections.forEach(section -> entries.putAll(section.options()));
        entries.putAll(catalogBundleService.getBundle());
        return entries;
    }

    private static List<Map<String, Object>> listingTypes() {
        return Arrays.stream(ListingType.values())
                .map(type -> {
                    Map<String, Object> option = EnumOptions.option(type.name(), type.getLabel());
                    option.put("discountable", DiscountEligibility.isDiscountable(type));
                    return option;
                })
                .collect(Collectors.toCollection(ArrayList::new));
    }

    private static List<Map<String, Object>> currencies() {
        return Arrays.stream(Currency.values())
                .map(currency -> {
                    Map<String, Object> option = EnumOptions.option(currency.name(), currency.getLabel());
                    option.put("symbol", currency.getSymbol());
                    return option;
                })
                .collect(Collectors.toCollection(ArrayList::new));
    }

    private Map<String, Object> listingFeeConfig() {
        var config = listingFeePaymentService.getListingFeeConfig();
        Map<String, Object> entry = new LinkedHashMap<>();
        entry.put("creationFee", config.getCreationFee());
        entry.put("taxPercentage", config.getTaxPercentage());
        entry.put("taxAmount", config.getTaxAmount());
        entry.put("totalCreationFee", config.getTotalCreationFee());
        entry.put("feeBearingTypes", config.getFeeBearingTypes());
        entry.put("cacheVersion", EnumOptions.version(
                config.getCreationFee(), config.getTaxPercentage(), config.getTotalCreationFee()));
        return entry;
    }
}
