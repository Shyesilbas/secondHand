package com.serhat.secondhand.shipping.application;

import com.serhat.secondhand.core.application.EnumSection;
import com.serhat.secondhand.core.util.EnumOptions;
import com.serhat.secondhand.shipping.entity.enums.ShippingStatus;
import com.serhat.secondhand.shipping.port.out.CargoProviderPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/** Shipping statuses and the cargo companies in use. */
@Component
@RequiredArgsConstructor
class ShippingEnumSection implements EnumSection {

    private final List<CargoProviderPort> cargoProviders;

    @Override
    public Map<String, Object> entries() {
        return Map.of(
                "shippingStatuses", EnumOptions.of(ShippingStatus.values(), ShippingStatus::getLabel),
                "carriers", cargoProviders.stream()
                        .map(provider -> EnumOptions.option(provider.providerName(), provider.providerName()))
                        .toList());
    }
}
