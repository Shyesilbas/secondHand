package com.serhat.secondhand.listing.application.attribute;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.serhat.secondhand.core.seed.SeedJsonReader;
import com.serhat.secondhand.listing.domain.entity.attribute.ListingAttributeDefinition;
import com.serhat.secondhand.listing.domain.entity.enums.base.ListingType;
import com.serhat.secondhand.listing.domain.repository.attribute.ListingAttributeDefinitionRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class ListingAttributeDataInitializerTest {

    @Test
    void sharedDefinition_becomesOneRowPerScope_withItsOwnId() {
        ListingAttributeDefinitionRepository repository = mock(ListingAttributeDefinitionRepository.class);

        new ListingAttributeDataInitializer(repository, new SeedJsonReader(new ObjectMapper())).run();

        ArgumentCaptor<ListingAttributeDefinition> saved = ArgumentCaptor.forClass(ListingAttributeDefinition.class);
        verify(repository, atLeastOnce()).save(saved.capture());
        List<ListingAttributeDefinition> tramer = saved.getAllValues().stream()
                .filter(d -> d.getListingType() == ListingType.VEHICLE && "tramerAmount".equals(d.getAttrKey()))
                .toList();
        assertThat(tramer).extracting(ListingAttributeDefinition::getScopeKey)
                .containsExactly("CAR", "COMMERCIAL", "TRUCK", "MOTORCYCLE");
        assertThat(tramer).extracting(ListingAttributeDefinition::getId).doesNotHaveDuplicates();
        assertThat(saved.getAllValues()).filteredOn(d -> "sellerKind".equals(d.getAttrKey())).singleElement()
                .extracting(ListingAttributeDefinition::getScopeKey).isEqualTo(ListingAttributeDefinition.ALL_SCOPES);
    }
}
