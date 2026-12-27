# Checkout akışı

Alıcı "öde" dediğinde neler olduğunu ve bir adım başarısız olursa nelerin geri alındığını anlatır. Giriş noktası: [`CheckoutOrchestrator.executeCheckout`](../src/main/java/com/serhat/secondhand/checkout/application/CheckoutOrchestrator.java).

İlgili: [ödeme](payment-strategy-and-provider-extension-guide.md) · [fiyat ve kupon](pricing-coupon-and-campaign-architecture.md) · [escrow](escrow-lifecycle-and-state-machine.md) · [stok](stock-reservation-and-reconciliation.md) · [teklif](offer-system-and-concurrency-locks.md)

## 1. Adımlar

`POST /api/v1/orders/checkout` tek bir veritabanı transaction'ında çalışır. Sepette üç satıcı varsa üç sipariş oluşur; ya hepsi tamamlanır ya hiçbiri.

```mermaid
sequenceDiagram
    actor Buyer as Alıcı
    participant CO as CheckoutOrchestrator
    participant Redis
    participant DB as PostgreSQL
    participant Kafka

    Buyer->>CO: checkout isteği
    CO->>CO: kısıtlama kontrolü, sepet, teklif, fiyat
    CO->>Redis: stoğu ayır (15 dk)
    CO->>DB: satıcı başına bir sipariş
    loop her sipariş
        CO->>DB: ödeme + escrow kaydı
    end
    CO->>DB: kuponu kullan, teklifi kapat, sepeti boşalt
    Note over CO,DB: commit
    CO->>Redis: ayırmayı "satıldı, DB'de düşülecek" işaretine çevir
    CO->>Buyer: siparişler ve toplam
    DB-->>Kafka: payment.completed.v1 (outbox)
    Kafka-->>DB: kalıcı stok düşer
```

1. **Kısıtlama:** `CHECKOUT` eylemi kısıtlanmış kullanıcı durdurulur (`UserRestrictionService`). Yalnızca sohbeti kısıtlanmış kullanıcı alışveriş yapabilir.
2. **Fiyat:** `CheckoutPricingContextFactory` sepeti ve varsa kabul edilmiş teklifi okur, `priceCartForCheckout` ile fiyatı hesaplar. Kupon geçersizse checkout hata koduyla durur. Sepet önizlemesi geçersiz kuponu düşürüp devam eder, checkout bunu yapmaz; alıcı görmediği bir fiyatı ödemez.
3. **Engelleme:** Alıcı ile satıcılardan biri birbirini engellemişse satın alma yapılmaz (`UserBlockService`).
4. **Stok:** İlanlar `ACTIVE` olmalıdır (`INVALID_LISTING_STATUS`). Adetler Redis'te alıcı adına ayrılır. Bir ürün bile yetmezse o ana kadar ayrılanlar bırakılır. Redis hatasında `STOCK_RESERVATION_ERROR` döner.
5. **Siparişler:** `OrderCreationService` sepeti satıcıya göre böler. Teslimat ve fatura adresinin alıcıya ait olduğunu kontrol eder. Kupon indirimi satırlara tutarlarıyla orantılı dağıtılır. Sipariş numarası `ORD-` + zaman + 8 karakterdir.
6. **Ödeme ve escrow:** Her sipariş için cüzdandan ödeme alınır, sonra `EscrowService.hold` parayı escrow'da tutar. Sipariş `CONFIRMED` (kargo) ya da `MEETUP_PENDING` (güvenli buluşma) olur. Sözleşme ve OTP kontrolü `PaymentPreCheckService`'tedir.
7. **Kapanış:** Kupon bir kez kullanılır ve indirim alan ilk siparişe bağlanır. Teklif `COMPLETED` olur, sepet silinir.

Her siparişin `externalId` değeri ödemenin idempotency key'idir; aynı sipariş iki kez tahsil edilmez.

## 2. Kargo ücreti

- Her kargo siparişine sabit ücret yazılır (`app.platform.shipping.fee`) ve ayrı bir `SHIPPING_FEE` ödemesi olarak alınır. `Order.totalAmount` yalnızca ürün tutarıdır; checkout sonucundaki toplam kargoyu içerir.
- Siparişin kupon sonrası ürün tutarı `app.platform.shipping.free-threshold` değerine ulaşırsa alıcı kargo ödemez. Ücret satıcıya yazılır (`orders.seller_shipping_charge`) ve escrow serbest bırakılırken kesilir.
- Satış komisyonu checkout'ta alınmaz, [escrow](escrow-lifecycle-and-state-machine.md) kaydında hesaplanır.

## 3. Bir şey ters giderse

| Nerede | Ne olur |
| :--- | :--- |
| Sipariş, ödeme, kupon ya da teklif adımı hata döner | Ayrılan stok hemen bırakılır. Metot hata `Result`'ı döner ve [`ResultRollbackAspect`](error-handling-and-contract-architecture.md) siparişleri ve ödemeleri geri aldırır. Veritabanında `CANCELLED` sipariş kalmaz. |
| Ödeme başarısız sonuç verir | Aynı geri alma; alıcı `PAYMENT_FAILED` görür. |
| Escrow kaydı açılamaz | `IllegalStateException` fırlar, stok bırakılır, transaction geri alınır. |
| Commit başarısız olur | `releaseReservedStockOnRollback` stoku bırakır; 15 dakika beklenmez. |
| Kafka gecikir | Sipariş geçerlidir. Kalıcı stok event işlenince düşer; o ana kadar Redis'teki işaret aynı adedin yeniden satılmasını önler. |

Teklifli checkout'ta stok, teklif kabul edildiğinden beri zaten ayrılıdır. Checkout başarısız olursa bu ayırma silinmez, alıcı ödeme süresi içinde yeniden deneyebilir.

Redis key'leri ve Lua script'leri [stok belgesinde](stock-reservation-and-reconciliation.md) anlatılır.
