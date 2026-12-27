package com.serhat.secondhand.showcase.application;

import com.serhat.secondhand.core.application.EnumSection;
import com.serhat.secondhand.core.util.EnumOptions;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

/** Showcase price and longest duration. */
@Component
@RequiredArgsConstructor
class ShowcaseEnumSection implements EnumSection {

    private final ShowcaseService showcaseService;

    @Override
    public Map<String, Object> entries() {
        var config = showcaseService.getShowcasePricingConfig();
        Map<String, Object> pricing = new LinkedHashMap<>();
        pricing.put("dailyCost", config.getDailyCost());
        pricing.put("taxPercentage", config.getTaxPercentage());
        pricing.put("dailyTaxAmount", config.getDailyTaxAmount());
        pricing.put("totalDailyCost", config.getTotalDailyCost());
        pricing.put("maxDays", config.getMaxDays());
        pricing.put("cacheVersion", EnumOptions.version(
                config.getDailyCost(), config.getTaxPercentage(), config.getTotalDailyCost()));
        return Map.of("showcasePricingConfig", pricing);
    }
}
