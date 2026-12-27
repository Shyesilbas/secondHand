package com.serhat.secondhand.order.application;

import com.serhat.secondhand.order.dto.OrderDto;
import com.serhat.secondhand.order.entity.Order;
import com.serhat.secondhand.order.entity.enums.OrderStatus;
import com.serhat.secondhand.order.mapper.OrderMapper;
import com.serhat.secondhand.order.repository.OrderRepository;
import com.serhat.secondhand.core.result.Result;
import com.serhat.secondhand.user.domain.entity.User;
import com.serhat.secondhand.user.domain.repository.AddressRepository;
import org.junit.jupiter.api.Test;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Finished orders are served from the order:completed cache for two hours, but can still be renamed. */
class OrderRenameCacheTest {

    @EnableCaching
    static class CachingConfig {
    }

    @Test
    void renamingAFinishedOrderDropsItsCachedCopy() {
        User user = User.builder().id(7L).build();
        Order order = Order.builder().id(5L).user(user).status(OrderStatus.COMPLETED).build();
        OrderValidationService validation = mock(OrderValidationService.class);
        when(validation.validateOwnership(5L, user)).thenReturn(Result.success(order));
        OrderRepository orders = mock(OrderRepository.class);
        when(orders.save(any(Order.class))).thenAnswer(call -> call.getArgument(0));
        var cacheManager = new ConcurrentMapCacheManager("order:completed");
        cacheManager.getCache("order:completed").put(5L, new OrderDto());
        cacheManager.getCache("order:completed").put(6L, new OrderDto());

        try (var context = new AnnotationConfigApplicationContext()) {
            context.register(CachingConfig.class);
            context.registerBean("cacheManager", ConcurrentMapCacheManager.class, () -> cacheManager);
            context.registerBean(OrderModificationService.class, () -> new OrderModificationService(orders,
                    mock(AddressRepository.class), mock(OrderMapper.class), validation, mock(OrderLogService.class)));
            context.refresh();
            context.getBean(OrderModificationService.class).updateOrderName(5L, "Yeni ad", user);
        }

        assertThat(cacheManager.getCache("order:completed").get(5L)).isNull();
        assertThat(cacheManager.getCache("order:completed").get(6L)).isNotNull();
    }
}
