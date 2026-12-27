package com.serhat.secondhand.listing.application.catalog;

import com.serhat.secondhand.listing.application.common.ListingFeePaymentService;
import com.serhat.secondhand.payment.dto.ListingFeeConfigDto;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ListingEnumSectionTest {

    @Test
    void joinsCommonEnumsTheFeeAndEveryCategory() {
        CatalogSection category = new CatalogSection() {
            @Override
            public Map<String, Object> rows() {
                return Map.of("bookTypes", List.of());
            }

            @Override
            public Map<String, Object> options() {
                return Map.of("bookSizes", List.of());
            }
        };
        ListingFeePaymentService fees = mock(ListingFeePaymentService.class);
        when(fees.getListingFeeConfig()).thenReturn(ListingFeeConfigDto.builder()
                .creationFee(new BigDecimal("100.00"))
                .taxPercentage(new BigDecimal("20.00"))
                .taxAmount(new BigDecimal("20.00"))
                .totalCreationFee(new BigDecimal("120.00"))
                .build());

        Map<String, Object> entries = new ListingEnumSection(
                new CatalogBundleService(List.of(category)), List.of(category), fees).entries();

        assertThat(entries).containsOnlyKeys("listingTypes", "listingStatuses", "currencies", "colors",
                "listingFeeConfig", "bookSizes", "bookTypes");
        assertThat(entries.get("listingFeeConfig")).asInstanceOf(org.assertj.core.api.InstanceOfAssertFactories.MAP)
                .containsEntry("totalCreationFee", new BigDecimal("120.00"))
                .containsKey("cacheVersion");
    }
}
