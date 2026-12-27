package com.serhat.secondhand.order.application;

import com.serhat.secondhand.core.application.EnumSection;
import com.serhat.secondhand.core.util.EnumOptions;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import org.springframework.stereotype.Component;

import java.util.Map;

/** Order statuses, and which of them still allow a cancel, refund or edit. */
@Component
class OrderEnumSection implements EnumSection {

    @Override
    public Map<String, Object> entries() {
        return Map.of(
                "orderStatuses", EnumOptions.of(OrderStatus.values(), OrderStatus::getDisplayName),
                "cancellableOrderStatuses", EnumOptions.names(OrderStatus.CANCELLABLE_STATUSES),
                "refundableOrderStatuses", EnumOptions.names(OrderStatus.REFUNDABLE_STATUSES),
                "modifiableOrderStatuses", EnumOptions.names(OrderStatus.MODIFIABLE_STATUSES));
    }
}
