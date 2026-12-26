package com.serhat.secondhand.inventory;

import com.serhat.secondhand.inventory.application.InventoryRedisReservationService;
import com.serhat.secondhand.inventory.application.StockReservationReconciliationScheduler;
import com.serhat.secondhand.inventory.domain.entity.Inventory;
import com.serhat.secondhand.inventory.domain.repository.InventoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.HashOperations;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.util.Iterator;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.*;

class StockReservationReconciliationSchedulerTest {

    private static final UUID LISTING = UUID.fromString("00000000-0000-0000-0000-0000000000aa");
    private static final String STOCK_KEY = "v4:inventory:stock:" + LISTING;
    private static final String HOLDS_KEY = "v4:inventory:holds:" + LISTING;

    private final StringRedisTemplate redis = mock(StringRedisTemplate.class);
    @SuppressWarnings("unchecked")
    private final ValueOperations<String, String> values = mock(ValueOperations.class);
    @SuppressWarnings("unchecked")
    private final HashOperations<String, String, String> hashes = mock(HashOperations.class);
    private final Map<String, String> stored = new HashMap<>();
    private final InventoryRepository inventoryRepository = mock(InventoryRepository.class);
    private final InventoryRedisReservationService reservations = mock(InventoryRedisReservationService.class);
    private final StockReservationReconciliationScheduler scheduler =
            new StockReservationReconciliationScheduler(redis, inventoryRepository, reservations);

    @BeforeEach
    void setUp() {
        when(redis.opsForValue()).thenReturn(values);
        when(redis.<String, String>opsForHash()).thenReturn(hashes);
        givenHolds(Map.of());
        when(values.multiGet(anyCollection())).thenAnswer(i ->
                i.<Collection<String>>getArgument(0).stream().map(stored::get).toList());
        when(reservations.compareAndSetStock(any(), anyString(), anyInt())).thenReturn(true);
    }

    private void givenRedis(String stock, Map<String, String> reservationKeys, Map<String, String> pendingKeys) {
        stubScan("v4:inventory:stock:*", List.of(STOCK_KEY));
        stored.put(STOCK_KEY, stock);
        stubScan("v4:inventory:reservation:*", List.copyOf(reservationKeys.keySet()));
        stored.putAll(reservationKeys);
        stubScan("v4:inventory:pending:*", List.copyOf(pendingKeys.keySet()));
        stored.putAll(pendingKeys);
    }

    /** The scan runs twice: once to give back ended holds, once to count what is left. */
    private void givenHolds(Map<String, String> quantityByUser) {
        List<String> keys = quantityByUser.isEmpty() ? List.of() : List.of(HOLDS_KEY);
        when(hashes.entries(HOLDS_KEY)).thenReturn(quantityByUser);
        when(redis.scan(argThat((ScanOptions o) -> o != null && "v4:inventory:holds:*".equals(o.getPattern()))))
                .thenAnswer(i -> cursorOver(keys));
    }

    private void givenDbAvailable(int available) {
        when(inventoryRepository.findByListingIdIn(List.of(LISTING)))
                .thenReturn(List.of(Inventory.builder().listingId(LISTING).availableQuantity(available).build()));
    }

    private void stubScan(String pattern, List<String> keys) {
        Cursor<String> cursor = cursorOver(keys);
        when(redis.scan(argThat((ScanOptions o) -> o != null && pattern.equals(o.getPattern())))).thenReturn(cursor);
    }

    @SuppressWarnings("unchecked")
    private static Cursor<String> cursorOver(List<String> keys) {
        Iterator<String> it = keys.iterator();
        Cursor<String> cursor = mock(Cursor.class);
        when(cursor.hasNext()).thenAnswer(i -> it.hasNext());
        when(cursor.next()).thenAnswer(i -> it.next());
        doCallRealMethod().when(cursor).forEachRemaining(any());
        return cursor;
    }

    @Test
    void endedHolds_areReclaimedBeforeTheStockIsRead() {
        givenRedis("4", Map.of(), Map.of());
        givenHolds(Map.of("9", "1"));
        givenDbAvailable(5);

        scheduler.reconcileOrphanedStockReservations();

        InOrder order = inOrder(reservations, values);
        order.verify(reservations).reclaimExpiredHolds(LISTING, 5);
        order.verify(values).multiGet(List.of(STOCK_KEY));
    }

    @Test
    void holdWhoseReservationJustEnded_isStillCounted() {
        // Its units come back through the hash entry; raising the stock here as well would return them twice
        givenRedis("4", Map.of(), Map.of());
        givenHolds(Map.of("9", "1"));
        givenDbAvailable(5);

        scheduler.reconcileOrphanedStockReservations();

        verify(reservations, never()).compareAndSetStock(any(), anyString(), anyInt());
    }

    @Test
    void holdWithRunningReservation_isCountedOnce() {
        givenRedis("4", Map.of("v4:inventory:reservation:9:" + LISTING, "1"), Map.of());
        givenHolds(Map.of("9", "1"));
        givenDbAvailable(5);

        scheduler.reconcileOrphanedStockReservations();

        verify(reservations, never()).compareAndSetStock(any(), anyString(), anyInt());
    }

    @Test
    void missingUnitsWithoutAnyHold_areRestoredFromDatabase() {
        givenRedis("3", Map.of(), Map.of());
        givenDbAvailable(5);

        scheduler.reconcileOrphanedStockReservations();

        verify(reservations).compareAndSetStock(LISTING, "3", 5);
    }

    @Test
    void paidButNotYetDeductedPurchase_isNotHandedOutAgain() {
        // Reservation consumed at checkout, PostgreSQL not yet decremented by InventoryKafkaConsumer
        givenRedis("4", Map.of(), Map.of("v4:inventory:pending:77:" + LISTING, "1"));
        givenDbAvailable(5);

        scheduler.reconcileOrphanedStockReservations();

        verify(reservations, never()).compareAndSetStock(any(), anyString(), anyInt());
    }

    @Test
    void activeReservationsAndPendingPurchases_areSubtracted() {
        givenRedis("1", Map.of("v4:inventory:reservation:9:" + LISTING, "2"),
                Map.of("v4:inventory:pending:77:" + LISTING, "1"));
        givenDbAvailable(5);

        scheduler.reconcileOrphanedStockReservations();

        // 5 - 2 reserved - 1 pending = 2
        verify(reservations).compareAndSetStock(LISTING, "1", 2);
    }

    @Test
    void holdsOfOtherListings_areNotCounted() {
        UUID other = UUID.randomUUID();
        givenRedis("5", Map.of("v4:inventory:reservation:9:" + other, "2"), Map.of());
        givenDbAvailable(5);

        scheduler.reconcileOrphanedStockReservations();

        verify(reservations, never()).compareAndSetStock(any(), anyString(), anyInt());
    }

    @Test
    void holdsAboveDatabaseQuantity_clampToZero() {
        givenRedis("1", Map.of(), Map.of("v4:inventory:pending:77:" + LISTING, "2"));
        givenDbAvailable(1);

        scheduler.reconcileOrphanedStockReservations();

        verify(reservations).compareAndSetStock(LISTING, "1", 0);
    }

    @Test
    void unreadableHold_skipsListing() {
        givenRedis("3", Map.of("v4:inventory:reservation:9:" + LISTING, "abc"), Map.of());
        givenDbAvailable(5);

        scheduler.reconcileOrphanedStockReservations();

        verify(reservations, never()).compareAndSetStock(any(), anyString(), anyInt());
    }

    @Test
    void concurrentChange_isNotOverwrittenAndDoesNotFail() {
        givenRedis("3", Map.of(), Map.of());
        givenDbAvailable(5);
        when(reservations.compareAndSetStock(LISTING, "3", 5)).thenReturn(false);

        scheduler.reconcileOrphanedStockReservations();

        verify(reservations).compareAndSetStock(LISTING, "3", 5);
        verify(values, never()).set(anyString(), anyString());
    }

    @Test
    void holdBeyondTheFirstBatch_isStillCounted() {
        Map<String, String> holds = new LinkedHashMap<>();
        for (int i = 0; i < 500; i++) {
            holds.put("v4:inventory:reservation:" + i + ":" + UUID.randomUUID(), "1");
        }
        stored.put(STOCK_KEY, "3");
        stored.putAll(holds);
        String last = "v4:inventory:reservation:9:" + LISTING;
        stored.put(last, "2");
        List<String> keys = new ArrayList<>(holds.keySet());
        keys.add(last);
        stubScan("v4:inventory:stock:*", List.of(STOCK_KEY));
        stubScan("v4:inventory:reservation:*", keys);
        stubScan("v4:inventory:pending:*", List.of());
        givenDbAvailable(5);

        scheduler.reconcileOrphanedStockReservations();

        verify(reservations, never()).compareAndSetStock(any(), anyString(), anyInt());
    }

    @Test
    void holdExpiredBetweenScanAndRead_isIgnored() {
        givenRedis("3", Map.of("v4:inventory:reservation:9:" + LISTING, "2"), Map.of());
        stored.remove("v4:inventory:reservation:9:" + LISTING);
        givenDbAvailable(5);

        scheduler.reconcileOrphanedStockReservations();

        verify(reservations).compareAndSetStock(LISTING, "3", 5);
    }

    @Test
    void incompleteRedisRead_changesNothing() {
        givenRedis("3", Map.of(), Map.of());
        when(values.multiGet(anyCollection())).thenReturn(null);
        givenDbAvailable(5);

        scheduler.reconcileOrphanedStockReservations();

        verify(reservations, never()).compareAndSetStock(any(), anyString(), anyInt());
    }
}
