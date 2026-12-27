package com.serhat.secondhand.order.application;

import com.serhat.secondhand.order.dto.OrderDto;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Component;

import java.util.function.Supplier;

/**
 * Cache boundary for terminal orders ({@code order:completed}: COMPLETED, CANCELLED, REFUNDED),
 * separated from {@link OrderQueryService} so lookups pass through the Spring cache proxy without
 * self-injection.
 */
@Component
@Slf4j
public class CompletedOrderCache {

    @Cacheable(value = "order:completed", key = "#orderId")
    public OrderDto getOrCompute(Long orderId, Supplier<OrderDto> loader) {
        log.info("[CACHE MISS] order:completed:{}", orderId);
        return loader.get();
    }
}
