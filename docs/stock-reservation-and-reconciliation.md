# Stok Rezervasyonu ve Reconciliation Rehberi

Bu doküman stoğun Redis'te nasıl rezerve edildiğini, ödeme sonrası PostgreSQL'e nasıl yansıdığını ve iki taraf arasındaki farkın (drift) nasıl onarıldığını anlatır. Kod blokları projeden alınmıştır. Modül özeti: [inventory/README.md](../src/main/java/com/serhat/secondhand/inventory/README.md).

İlgili dokümanlar: [redis-and-kafka-architecture.md](redis-and-kafka-architecture.md), [order-lifecycle-and-compensation-management.md](order-lifecycle-and-compensation-management.md).

---

## 1. Neden iki ayrı stok kaydı var?

| Kayıt | Nerede | Görevi |
| :--- | :--- | :--- |
| Satılabilir stok | Redis, `v4:inventory:stock:{listingId}` | Checkout anında hızlı ve atomik kontrol. Satır kilidi (`SELECT ... FOR UPDATE`) beklenmez. |
| Kalıcı stok | PostgreSQL, `Inventory.availableQuantity` | Asıl kayıt. Ödeme tamamlandıktan sonra Kafka consumer'ı ile düşülür. |

İki kayıt aynı anda güncellenmediği için aralarında kısa süreli fark olması normaldir. Bu farkın **kimin elinde olduğu** Redis'teki yardımcı key'lerle takip edilir; reconciliation job'u yalnızca bu key'lerle açıklanamayan farkı düzeltir.

## 2. Redis key'leri

Key adları [`RedisKeys`](../src/main/java/com/serhat/secondhand/core/redis/RedisKeys.java), süre [`InventoryRedisReservationService`](../src/main/java/com/serhat/secondhand/inventory/application/InventoryRedisReservationService.java) içindedir:

```java
public static final String STOCK_PREFIX = "v4:inventory:stock:";
public static final String STOCK_RESERVATION_PREFIX = "v4:inventory:reservation:";
public static final String STOCK_HOLDS_PREFIX = "v4:inventory:holds:";
public static final String STOCK_PENDING_PURCHASE_PREFIX = "v4:inventory:pending:";
static final Duration PENDING_PURCHASE_TTL = Duration.ofHours(24);
```

| Key | Değer | TTL | Anlamı |
| :--- | :--- | :--- | :--- |
| `v4:inventory:stock:{listingId}` | adet | yok | Şu an kimsenin tutmadığı, satılabilir adet. |
| `v4:inventory:reservation:{userId}:{listingId}` | adet | 15 dk (`app.checkout.reservation-ttl-seconds`, varsayılan 900) | Kullanıcının checkout sırasında tuttuğu adet; TTL'i ayırmanın ne kadar süreceğini belirler. |
| `v4:inventory:holds:{listingId}` | hash: `userId` → adet | yok | Rezervasyonların stoktan düştüğü adetlerin kaydı. Satır, adet stoğa dönene ya da satın alınana kadar kalır. |
| `v4:inventory:pending:{orderItemId}:{listingId}` | adet | 24 saat (yalnızca emniyet) | Ödemesi alınmış ama PostgreSQL'den henüz düşülmemiş adet. |

Rezervasyon key'i TTL ile kendiliğinden silinir ama stok sayacını artıramaz. `holds` hash'i bu yüzden vardır: süresi dolan rezervasyonun adedi kaybolmaz ve satır, adetle birlikte tek script içinde silindiği için aynı adet iki kez geri verilemez.

---

## 3. Uçtan uca akış

```mermaid
sequenceDiagram
    autonumber
    participant UI as CheckoutPage
    participant CO as CheckoutOrchestrator
    participant R as Redis (Lua)
    participant DB as PostgreSQL
    participant K as Kafka
    participant IC as InventoryKafkaConsumer

    UI->>R: POST /api/checkout/initiate → reserve_stock_with_ttl.lua
    Note over R: stock -= adet, reservation key (15 dk), holds[userId] = adet
    UI->>CO: POST /api/v1/orders/checkout
    CO->>R: reserveStock (aynı script, zaten tutulan adet tekrar düşülmez)
    CO->>DB: order + payment + escrow + payment_outbox_events
    CO-->>R: commit sonrası: consume_reservation.lua (hold → pending)
    DB-->>K: PaymentOutboxWorker → payment.completed.v1
    K->>IC: ITEM_PURCHASE event'i
    IC->>DB: availableQuantity -= adet (0 ise ilan SOLD)
    IC-->>R: commit sonrası: pending key sil
```

### 3.1 Rezervasyon: `reserve_stock_with_ttl.lua`

[`CheckoutStockReservationService.reserveStock`](../src/main/java/com/serhat/secondhand/checkout/application/CheckoutStockReservationService.java) sepetteki her satır için script'i çağırır. Bir satır başarısız olursa o ana kadar alınan rezervasyonlar geri bırakılır:

```java
redisReservationService.reserveStockWithTtl(userId, listingId, requestedQty, reservationTtlSeconds);
reserved.merge(listingId, requestedQty, Integer::sum);
// catch (BusinessException e) -> releaseReservedStock(userId, reserved); return Result.error(...)
```

Script'in üç önemli davranışı vardır ([`reserve_stock_with_ttl.lua`](../src/main/resources/scripts/reserve_stock_with_ttl.lua)):

```lua
-- 1) Kullanıcının zaten tuttuğu adet tekrar düşülmez. Süresi dolmuş ama henüz geri verilmemiş
--    kendi adedi de hash'te durduğu için ona yeniden yeter.
local live = redis.call('GET', reservationKey)
local held = tonumber(redis.call('HGET', holdsKey, userId) or live) or 0
local delta = requestedQty - held
if live and held > 0 and delta <= 0 then
    ...  -- kalan süre 120 sn'den azsa 120 sn'ye çıkarılır
    return tonumber(redis.call('GET', stockKey)) or 0
end

-- 2) Stok key'i yoksa PostgreSQL adedinden tutulan adetler çıkarılarak kurulur (lazy init)

-- 3) Yeterliyse stok, rezervasyon (TTL ile) ve hash satırı birlikte yazılır
if currentStock < delta then return -1 end
local remaining = currentStock - delta
redis.call('SET', stockKey, remaining)
redis.call('SET', reservationKey, requestedQty, 'EX', math.max(ttlSeconds, redis.call('TTL', reservationKey)))
redis.call('HSET', holdsKey, userId, requestedQty)
return remaining
```

- `-1` dönerse servis önce [`reclaim_expired_holds.lua`](../src/main/resources/scripts/reclaim_expired_holds.lua) ile ilanın süresi dolmuş ayırmalarını stoğa geri verir ve bir kez daha dener. Geri verilecek adet yoksa ya da ikinci deneme de yetmezse `INSUFFICIENT_STOCK` (`BusinessException`) fırlar. Stok yeterliyse ek çağrı yapılmaz.
- Aynı adetle tekrar çağrı (sayfa yenileme, checkout'un ikinci çağrısı) erken döner; **TTL sıfırlanmaz**, sayaç kaldığı yerden devam eder. Tek istisna son 120 saniyedir (`MIN_REMAINING_HOLD_SECONDS`): süresi dolan adet hemen başkasına geçebildiği için, ayırma ödeme transaction'ı sürerken bitmesin diye 120 saniyeye tamamlanır. Adet artırılırsa yalnızca fark düşülür ve TTL yeniden başlar; kabul edilmiş teklif gibi daha uzun süren bir ayırma kısalmaz.
- `initiate` cevabındaki `remainingTtlSeconds`, kullanıcının rezervasyonları arasındaki en küçük kalan süredir.

### 3.2 Vazgeçme ve süre dolması

- **Açık iptal:** `DELETE /api/checkout/reservation/{listingId}` → [`cancel_user_reservation.lua`](../src/main/resources/scripts/cancel_user_reservation.lua) rezervasyondaki adedi okur, stoğa geri ekler, key'i siler. Stok key'i yoksa yeniden oluşturmaz.
- **Checkout hatası:** `CheckoutOrchestrator` sipariş, ödeme ya da kupon adımı hata verirse `releaseReservedStock` çağırır; commit'in kendisi başarısız olursa `releaseReservedStockOnRollback` devreye girer.
- **TTL doldu:** Rezervasyon key'i Redis tarafından silinir, stok sayacı o anda artmaz; adet `holds` hash'inde kalır. Kimse beklemez:
  - Aynı alıcı yeniden ayırırsa kendi adedini yeni bir TTL ile geri alır.
  - Başka bir alıcının isteği stok yetmediği için reddedilecekse, süresi dolmuş adetler aynı çağrı içinde stoğa döner ve istek yeniden denenir.
  - İlanı kimse istemezse adet bir sonraki reconciliation turunda stoğa döner (§4).

`reclaim_expired_holds.lua` stoğu hiçbir zaman `PostgreSQL adedi − süren ayırmalar` değerinin üstüne çıkarmaz. Böylece satın alması PostgreSQL'e yansımış ama hash satırı bir Redis hatası yüzünden silinememiş bir adet yeniden satışa çıkmaz.

### 3.3 Satın alma: rezervasyon → pending işareti

Checkout transaction'ı commit olduktan sonra [`consume_reservation.lua`](../src/main/resources/scripts/consume_reservation.lua) ayırmayı pending işaretine çevirir: pending key'i yazar, hash satırını ve rezervasyon key'ini siler. Redis stoğu değişmez; adet hâlâ "alınmış" sayılır.

- Hepsi tek script'tir; job hiçbir anda "ne ayırma ne pending" görüp adedi yanlışlıkla geri vermez.
- Tutulan ve satın alınan adet farklıysa stok aradaki fark kadar düzeltilir. Ayırma bu sırada dolmuş ve geri verilmişse adet stoktan yeniden düşülür.
- Çağrı hata verirse hash satırı kalır; adet, TTL bitene kadar kimseye verilmez, sonra yukarıdaki PostgreSQL sınırı geçerlidir.

### 3.4 PostgreSQL düşümü: `InventoryKafkaConsumer`

[`InventoryKafkaConsumer`](../src/main/java/com/serhat/secondhand/inventory/application/InventoryKafkaConsumer.java) `payment.completed.v1` topic'ini dinler (group `inventory-sync-consumers`):

```java
if (!PaymentTransactionType.ITEM_PURCHASE.name().equals(event.transactionType())) {
    return;   // ilan ücreti, vitrin vb. ödemeler stok düşmez
}
clearPendingPurchaseAfterCommit(event);

String dedupeKey = "inventory:payment:" + event.paymentId();
int inserted = processedKafkaEventRepository.insertIfNotExists(dedupeKey, "inventory-sync-consumers");
if (inserted == 0) { return; }   // mükerrer mesaj

inventoryService.reserveQuantity(event.listingId(), quantityToDeduct);
if (inventoryService.getAvailableQuantity(event.listingId()) <= 0) {
    listing.setStatus(ListingStatus.SOLD);
}
```

- Düşüm `InventoryRepository.deductIfAvailable` ile koşullu yapılır; stok yetmezse `INSUFFICIENT_STOCK` fırlar, Kafka 2 kez daha dener ve mesaj `payment.completed.v1.DLT`'ye düşer.
- Pending işareti yalnızca transaction commit olursa silinir. Rollback'te işaret kalır ve adet tutulmaya devam eder.
- Mesaj 24 saatten uzun süre DLT'de kalırsa pending işareti TTL ile silinir; bu durumda stok elle düzeltilmelidir.

### 3.5 İptal ve iade

Sipariş iptal/iade edildiğinde stok senkron geri alınır: PostgreSQL'de `InventoryService.restoreQuantity` (aynı transaction), commit sonrası Redis'te [`release_stock.lua`](../src/main/resources/scripts/release_stock.lua). Script stok key'i yoksa oluşturmaz (`-1` döner); bir sonraki rezervasyon key'i PostgreSQL'den yükler. Ayrıntı: [order dokümanı](order-lifecycle-and-compensation-management.md).

---

## 4. Reconciliation job'u

[`StockReservationReconciliationScheduler`](../src/main/java/com/serhat/secondhand/inventory/application/StockReservationReconciliationScheduler.java) varsayılan olarak 5 dakikada bir çalışır (`app.inventory.reconciliation.interval`, ilk çalışma açılıştan 60 sn sonra).

**Kural:**

```
beklenen Redis stoğu = PostgreSQL availableQuantity − ayrılmış adetler (holds) − pending satın almalar
```

```mermaid
flowchart TD
    Z[SCAN holds:*<br/>süresi dolan ayırmaları geri ver] --> A[SCAN v4:inventory:stock:*]
    A --> B[SCAN reservation:*, holds:* ve pending:*<br/>ilan bazında topla]
    B --> C[PostgreSQL: findByListingIdIn<br/>500'lük batch]
    C --> D{gözlenen == beklenen?}
    D -- Evet --> E[Dokunma]
    D -- Hayır --> F[compare_and_set_stock.lua]
    F -- 1 --> G[Düzeltildi, WARN log]
    F -- 0 --> H[Stok arada değişti,<br/>sonraki tura bırak]
```

```java
int held = heldByListing.getOrDefault(listingIdStr, 0);
int expected = inventory.getAvailableQuantity() - held;
if (expected < 0) { expected = 0; }          // tutulan adet DB'den fazlaysa 0'a çekilir
if (observedStock == expected) { return; }
boolean written = redisReservationService.compareAndSetStock(listingId, observed, expected);
```

Dikkat edilen noktalar:

- **`KEYS` kullanılmaz.** Key'ler `SCAN` ile (count 500) gezilir, değerler 500'lük `MGET` batch'leriyle okunur; Redis bloklanmaz ve key başına ağ turu yapılmaz.
- **Eksik okuma turu durdurur.** Bir `MGET` istenen sayıda değer dönmezse tur iptal edilir; eksik sayılmış rezervasyonlarla stok yükseltilmez.
- **Süresi dolan ama geri verilmemiş ayırma sayılır.** Adet hash satırıyla birlikte geri döneceği için job onu ayrıca eklemez. Hash satırı olmayan bir rezervasyon key'i (hash eklenmeden önce yazılmış) kendi değeriyle sayılır.
- **Okuma sırası:** önce stok değeri, sonra ayırmalar, sonra pending işaretleri, en son PostgreSQL. Bu okumalar arasında yer değiştiren bir adet en kötü ihtimalle iki kez sayılır (düzeltme eksik kalır, sonraki turda tamamlanır); hiç sayılmaması mümkün değildir.
- **Yazma compare-and-set'tir.** [`compare_and_set_stock.lua`](../src/main/resources/scripts/compare_and_set_stock.lua) değeri yalnızca job'un okuduğu değer hâlâ duruyorsa yazar. Job çalışırken yapılan bir rezervasyon ya da iptal ezilmez:
  ```lua
  local current = redis.call('GET', KEYS[1])
  if current == ARGV[1] then
      redis.call('SET', KEYS[1], ARGV[2])
      return 1
  end
  return 0
  ```
- **Sayısal olmayan değer:** Bir ilanın rezervasyon/pending değeri okunamıyorsa o ilan atlanır; eksik sayımla düzeltme yapılmaz.
- Stok key'i olmayan ilanlar job'un kapsamında değildir; key ilk rezervasyonda oluşur.

---

## 5. Senaryo tablosu

| Senaryo | Redis'te ne olur | Kim düzeltir |
| :--- | :--- | :--- |
| Ödeme başarılı | Rezervasyon → pending; consumer düşümü commit edince pending silinir. | Düzeltme gerekmez; beklenen = gözlenen. |
| Kullanıcı checkout'tan çıktı (iptal çağrısı geldi) | `cancel_user_reservation.lua` adedi geri ekler. | Anında. |
| Kullanıcı sekmeyi kapattı | Rezervasyon 15 dk sonra silinir, adet `holds` hash'inde kalır. | Aynı ürünü isteyen ilk alıcının isteği; kimse istemezse sonraki reconciliation turu. |
| Checkout commit oldu ama pending yazılamadı | Rezervasyon TTL'ine kadar adedi tutar; bu sırada consumer DB'yi düşer. | Rezervasyon bitince hash satırı silinir; stok PostgreSQL adedinin üstüne çıkmaz. |
| Consumer hata aldı (retry/DLT) | Pending işareti kalır, adet tutulur. | Mesaj yeniden işlenince; 24 saati geçerse elle. |
| DB stoğu elle değişti | Redis eski değerde kalır. | Reconciliation, en geç bir tur sonra. |
| Redis stok key'i silindi | Key yok. | İlk rezervasyon PostgreSQL'den yükler. |

## 6. Bilinen sınırlar

- Job Redis tabanlı ShedLock ile tek instance'ta çalışır (`@SchedulerLock(name = "stockReservationReconciliationScheduler")`, `lockAtMostFor` 4 dk 30 sn). Kilit süresi dolup iki tur çakışsa bile compare-and-set sayesinde yanlış değer yazılmaz, yalnızca iş tekrarlanır.
- `reserve_stock.lua` (TTL'siz rezervasyon) serviste tanımlıdır; checkout akışı kullanmaz.
- `POST /api/checkout/initiate` hata durumunda da `ResultResponses` zarfıyla döner; `CheckoutPage` hatayı gösterir ama ödemeyi kapatmaz: checkout stoğu kendisi yeniden ayırır, ayıramazsa siparişi reddeder.
