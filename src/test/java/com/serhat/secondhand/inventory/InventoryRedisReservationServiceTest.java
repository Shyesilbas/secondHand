package com.serhat.secondhand.inventory;

import com.serhat.secondhand.core.exception.BusinessException;
import com.serhat.secondhand.inventory.application.InventoryRedisReservationService;
import com.serhat.secondhand.inventory.application.InventoryService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.data.redis.core.script.RedisScript;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class InventoryRedisReservationServiceTest {

    private static final UUID LISTING = UUID.fromString("00000000-0000-0000-0000-0000000000aa");
    private static final String STOCK = "v4:inventory:stock:" + LISTING;
    private static final String HOLDS = "v4:inventory:holds:" + LISTING;
    private static final String RESERVATION = "v4:inventory:reservation:7:" + LISTING;

    private record Call(String script, List<String> keys, List<Object> args) {
    }

    private final StringRedisTemplate redis = mock(StringRedisTemplate.class);
    private final InventoryService inventoryService = mock(InventoryService.class);
    private final InventoryRedisReservationService service = new InventoryRedisReservationService(redis, inventoryService);
    private final List<Call> calls = new ArrayList<>();
    private final Deque<Long> answers = new ArrayDeque<>();

    @BeforeEach
    void setUp() {
        service.init();
        when(inventoryService.getAvailableQuantity(LISTING)).thenReturn(1);
        when(redis.execute(any(RedisScript.class), anyList(), any(Object[].class))).thenAnswer(i -> {
            Object[] all = i.getArguments();
            calls.add(new Call(((DefaultRedisScript<?>) all[0]).getScriptAsString(), i.getArgument(1),
                    Arrays.asList(all).subList(2, all.length)));
            return answers.poll();
        });
    }

    @Test
    void reserve_reclaimsEndedHoldsAndTriesAgainWhenStockIsShort() {
        // Another buyer's hold on the only unit has ended, but the unit is not back in the stock counter yet
        answers.addAll(List.of(-1L, 1L, 0L));

        assertThatCode(() -> service.reserveStockWithTtl(7L, LISTING, 1, 900L)).doesNotThrowAnyException();

        assertThat(calls).hasSize(3);
        assertThat(calls.get(1).keys()).containsExactly(STOCK, HOLDS);
        assertThat(calls.get(1).args()).containsExactly("v4:inventory:reservation:", LISTING.toString(), "1");
        assertThat(calls.get(2)).isEqualTo(calls.get(0));
    }

    @Test
    void reserve_isRefusedWhenNoHoldHasEnded() {
        answers.addAll(List.of(-1L, 0L));

        assertThatThrownBy(() -> service.reserveStockWithTtl(7L, LISTING, 1, 900L)).isInstanceOf(BusinessException.class);

        assertThat(calls).hasSize(2);
    }

    @Test
    void reserve_isRefusedWhenAnotherBuyerTakesTheReclaimedUnitFirst() {
        answers.addAll(List.of(-1L, 1L, -1L));

        assertThatThrownBy(() -> service.reserveStockWithTtl(7L, LISTING, 1, 900L)).isInstanceOf(BusinessException.class);

        assertThat(calls).hasSize(3);
    }

    @Test
    void reserve_doesNotReclaimWhenStockIsEnough() {
        answers.add(0L);

        service.reserveStockWithTtl(7L, LISTING, 1, 900L);

        assertThat(calls).hasSize(1);
        assertThat(calls.get(0).keys()).containsExactly(STOCK, RESERVATION, HOLDS);
        assertThat(calls.get(0).args()).containsExactly("1", "1", "900", "7", "120");
    }

    @Test
    void offerHold_extendsTheBuyersRunningCheckoutHoldToThePaymentDeadline() {
        answers.add(0L);

        service.reserveStockForAtLeast(7L, LISTING, 1, 86400L);

        // The last argument is the time a reused hold must still have
        assertThat(calls.get(0).args()).containsExactly("1", "1", "86400", "7", "86400");
    }

    @Test
    void purchase_turnsTheHoldIntoAPendingMarkerInOneScript() {
        // Separate commands would leave a moment with neither, letting reconciliation hand the units out again
        answers.add(2L);

        service.consumeReservationOnPurchase(7L, LISTING, 77L, 2);

        assertThat(calls).hasSize(1);
        assertThat(calls.get(0).keys()).containsExactly(STOCK, RESERVATION, HOLDS, "v4:inventory:pending:77:" + LISTING);
        assertThat(calls.get(0).args()).containsExactly("7", "2", String.valueOf(24 * 3600));
    }
}
