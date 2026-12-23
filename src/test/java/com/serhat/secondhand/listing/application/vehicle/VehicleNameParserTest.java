package com.serhat.secondhand.listing.application.vehicle;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class VehicleNameParserTest {

    @Test
    void years_readsOpenAndClosedRanges() {
        assertThat(VehicleNameParser.years("A1 Sportback (2018–, GB)")).isEqualTo(new VehicleNameParser.Years(2018, null));
        assertThat(VehicleNameParser.years("A1 Sportback (2010–2018, 8X)")).isEqualTo(new VehicleNameParser.Years(2010, 2018));
        assertThat(VehicleNameParser.years("Mk7")).isEqualTo(new VehicleNameParser.Years(null, null));
    }

    @Test
    void engineSpecs_readsPowerAndCapacity() {
        assertThat(VehicleNameParser.engineSpecs("1.6 TDI 115")).isEqualTo(new VehicleNameParser.EngineSpecs(115, 1600));
        assertThat(VehicleNameParser.engineSpecs("999cc Inline-4 ShiftCam (205 hp)")).isEqualTo(new VehicleNameParser.EngineSpecs(205, 999));
        assertThat(VehicleNameParser.engineSpecs("Long Range")).isEqualTo(new VehicleNameParser.EngineSpecs(null, null));
    }
}
