# Stok ayırma ve düzeltme

Ödeme ekranındaki ürünün başkasına satılmasını nasıl önlediğimizi ve iki stok kaydının nasıl eşit tutulduğunu anlatır. Modül özeti: [inventory/README.md](../src/main/java/com/serhat/secondhand/inventory/README.md).

## 1. İki stok kaydı

| Kayıt | Yeri | Ne zaman değişir |
| :--- | :--- | :--- |
| Satılabilir stok | Redis | Alıcı ödeme ekranına girdiği anda düşer. |
| Kalıcı stok (asıl kayıt) | PostgreSQL, `Inventory.availableQuantity` | Ödemeden birkaç saniye sonra, Kafka event'i ile düşer. |

Redis kullanmamızın nedeni aynı ürüne aynı anda gelen isteklerin veritabanı kilidinde sıra beklememesidir. İki kayıt arasında kısa süreli fark normaldir. Farkın nedeni aşağıdaki yardımcı key'lerden okunur.

| Key | Süre | Anlamı |
| :--- | :--- | :--- |
| `v4:inventory:stock:{listingId}` | yok | Kimsenin ayırmadığı adet |
| `v4:inventory:reservation:{userId}:{listingId}` | 15 dk (`app.checkout.reservation-ttl-seconds`); teklifte ödeme süresi | Alıcının ayırdığı adet |
| `v4:inventory:holds:{listingId}` | yok | Kimin kaç adet ayırdığının listesi (`userId` → adet) |
| `v4:inventory:pending:{orderItemId}:{listingId}` | 24 saat | Ödendi, PostgreSQL'den henüz düşülmedi |

`holds` listesi neden var? Ayırma key'i süresi dolunca kendiliğinden silinir ama stok sayacını geri artıramaz. Liste sayesinde kaç adedin geri verileceği bilinir. Liste satırı ile stok aynı script'te değiştiği için bir adet iki kez geri verilemez.

## 2. Akış

```mermaid
sequenceDiagram
    participant A as Alıcı
    participant R as Redis
    participant DB as PostgreSQL
    participant K as Kafka

    A->>R: ödeme ekranı açılır: adet ayrılır (15 dk)
    A->>DB: öde: sipariş, ödeme, escrow, outbox satırı
    DB-->>R: commit sonrası: ayırma → pending
    DB-->>K: payment.completed.v1
    K->>DB: availableQuantity düşer, 0 ise ilan SOLD
    DB-->>R: pending silinir
```

### 2.1 Ayırma

`POST /api/checkout/initiate` ve checkout'un kendisi aynı script'i çağırır ([`reserve_stock_with_ttl.lua`](../src/main/resources/scripts/reserve_stock_with_ttl.lua)):

- Alıcının zaten ayırdığı adet tekrar düşülmez. Sayfayı yenilemek süreyi baştan başlatmaz.
- Adet artarsa yalnızca fark düşülür ve süre yeniden başlar. Daha uzun süren bir teklif ayırması kısalmaz.
- Kalan süre 120 saniyenin altındaysa 120 saniyeye çıkarılır; ödeme sürerken ayırma bitmesin.
- Redis'te stok kaydı yoksa PostgreSQL'den kurulur.
- Stok yetmezse önce süresi dolmuş ayırmalar geri verilir ve bir kez daha denenir. Yine yetmezse `INVENTORY_INSUFFICIENT_STOCK` döner. Sepetteki bir ürün ayrılamazsa ayrılmış olanlar da bırakılır.

### 2.2 Vazgeçme ve süre dolması

- **Checkout başarısız olursa** adet hemen stoğa döner.
- **Alıcı sekmeyi kapatırsa** 15 dakika sonra ayırma biter. Adet, ürünü isteyen bir sonraki alıcıya aynı istekte verilir; isteyen olmazsa en geç bir sonraki düzeltme turunda stoğa döner.

Geri verme hiçbir zaman stoğu PostgreSQL'deki adedin üstüne çıkarmaz.

### 2.3 Satın alma

Commit'ten sonra `consume_reservation.lua` ayırmayı tek adımda pending işaretine çevirir; stok sayısı değişmez. Sonra [`InventoryKafkaConsumer`](../src/main/java/com/serhat/secondhand/inventory/application/InventoryKafkaConsumer.java) PostgreSQL'den düşer ve işareti siler. Aynı event ikinci kez gelirse atlanır.

Event işlenemezse iki kez daha denenir, sonra `payment.completed.v1.DLT` topic'ine düşer. İşaret 24 saat durur; bu sürede çözülmezse stok elle düzeltilmelidir.

### 2.4 İptal ve iade

Adet, siparişle aynı transaction'da PostgreSQL'e, commit'ten sonra Redis'e geri eklenir.

## 3. Düzeltme job'u

[`StockReservationReconciliationScheduler`](../src/main/java/com/serhat/secondhand/inventory/application/StockReservationReconciliationScheduler.java) 5 dakikada bir (`app.inventory.reconciliation.interval`) önce süresi dolan ayırmaları geri verir, sonra şu hesabı kontrol eder:

```
Redis stoğu = PostgreSQL adedi - ayrılmış adetler - pending adetler
```

Tutmuyorsa Redis'i düzeltir ve `WARN` loglar.

- Yazmadan önce değerin hâlâ okuduğu değer olduğuna bakar (`compare_and_set_stock.lua`). O arada bir alıcı ürün ayırdıysa dokunmaz, sonraki tura bırakır.
- Bir ayırma okunamazsa düzeltme yapılmaz; eksik sayım stoğu olduğundan fazla gösterirdi.
- Redis `SCAN` ile gezilir, bloklanmaz. Birden çok sunucuda iş yalnızca birinde çalışır.

## 4. Ne olursa kim düzeltir?

| Durum | Sonuç |
| :--- | :--- |
| Commit oldu ama pending yazılamadı | Ayırma süresi dolana kadar adedi korur; o arada PostgreSQL düşer. |
| Biri veritabanında stoğu elle değiştirdi | En geç bir sonraki turda Redis'e yansır. |
| Redis stok kaydı silindi | İlk ayırma PostgreSQL'den yeniden kurar. |
| Event DLT'ye düştü | Mesaj yeniden işlenince düzelir; 24 saat geçerse elle. |
| `initiate` hata verdi | Ödeme sayfası hatayı gösterir ama ödemeyi kapatmaz; checkout stoğu kendisi yeniden ayırır, ayıramazsa siparişi reddeder. |
