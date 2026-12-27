# Sipariş yaşam döngüsü, iptal ve iade

Siparişin hangi durumlardan geçtiğini, zamanla nelerin kendiliğinden olduğunu ve iptal ile iadenin nasıl çalıştığını anlatır. Modül özeti: [order/README.md](../src/main/java/com/serhat/secondhand/order/README.md). Güvenli buluşmanın kod adımı [ayrı belgededir](safe-meetup-delivery-and-verification.md).

## 1. Durumlar

```mermaid
stateDiagram-v2
    [*] --> CONFIRMED: kargo, ödeme alındı
    [*] --> MEETUP_PENDING: güvenli buluşma, ödeme alındı

    CONFIRMED --> PROCESSING: 5 dk (zamanlayıcı)
    CONFIRMED --> SHIPPED: satıcı kargoladı
    PROCESSING --> SHIPPED: satıcı kargoladı
    SHIPPED --> DELIVERED: 5 dk (zamanlayıcı)
    DELIVERED --> COMPLETED: alıcı onayı ya da 72 saat
    DELIVERED --> REFUNDED: iade (48 saat içinde)

    MEETUP_PENDING --> HANDOVER_CONFIRMED: kod doğru
    MEETUP_PENDING --> VERIFICATION_LOCKED: 3 yanlış kod
    MEETUP_PENDING --> COMPLETED: alıcı kodsuz onayladı
    VERIFICATION_LOCKED --> MEETUP_PENDING: 15 dk sonraki ilk deneme
    VERIFICATION_LOCKED --> HANDOVER_CONFIRMED: yeni kod doğru
    HANDOVER_CONFIRMED --> COMPLETED: onay ya da 24 saat

    CONFIRMED --> CANCELLED: alıcı ya da sistem
    PROCESSING --> CANCELLED: yalnızca sistem
    MEETUP_PENDING --> CANCELLED: alıcı ya da sistem
    VERIFICATION_LOCKED --> CANCELLED: alıcı ya da sistem
```

`PENDING` yalnızca checkout sürerken vardır; kaydedilmiş bir siparişte görülmez. Ödeme başarısız olursa sipariş hiç oluşmaz.

| Durum | Alıcı iptal edebilir | İade edilebilir | Adres ve not değişir | Tamamlanabilir |
| :--- | :---: | :---: | :---: | :---: |
| `CONFIRMED` | evet | | evet | |
| `PROCESSING`, `SHIPPED` | | | | |
| `DELIVERED` | | evet | | evet |
| `MEETUP_PENDING` | evet | | | alıcı, kodsuz |
| `VERIFICATION_LOCKED` | evet | | | |
| `HANDOVER_CONFIRMED` | | | | evet |
| `COMPLETED`, `CANCELLED`, `REFUNDED` | | | | |

Bu kümeler `OrderStatus` içindeki `CANCELLABLE_STATUSES`, `REFUNDABLE_STATUSES`, `MODIFIABLE_STATUSES` ve `COMPLETABLE_STATUSES` sabitleridir. Satıcı `CONFIRMED` ve `PROCESSING` durumunda, tek satıcılı siparişi kargolayabilir (`ORDER_NOT_SHIPPABLE`, `ORDER_HAS_MULTIPLE_SELLERS`).

## 2. Kendiliğinden olanlar

[`OrderCompletionScheduler`](../src/main/java/com/serhat/secondhand/order/application/OrderCompletionScheduler.java) 5 dakikada bir çalışır. Süreler [`OrderBusinessConstants`](../src/main/java/com/serhat/secondhand/order/util/OrderBusinessConstants.java) içindedir.

| Sipariş | Ne kadar sonra | Sonuç |
| :--- | :--- | :--- |
| `CONFIRMED` | 5 dk (premium alıcıda 2 dk) | `PROCESSING` |
| `SHIPPED` | 5 dk (premium alıcıda 2 dk) | `DELIVERED` |
| Kargolanmamış | Siparişten 72 saat sonra | İptal, para alıcıya döner |
| `DELIVERED` | Teslimden 72 saat sonra | `COMPLETED`, para satıcıya |
| `HANDOVER_CONFIRMED` | Kod doğrulandıktan 24 saat sonra | `COMPLETED`, para satıcıya |
| Tamamlanmamış buluşma | Siparişten 7 gün sonra | İptal, para alıcıya döner |
| Kargolanmamış ve bütün kalemlerin satıcısı banlı | Bir sonraki çalışmada | İptal, para alıcıya döner |

- Her adımda en fazla 200 sipariş alınır. Her sipariş kendi transaction'ında yeniden kontrol edilir; birindeki hata diğerlerini durdurmaz ve o sipariş sonraki çalışmada tekrar denenir.
- Birden çok sunucu varsa iş yalnızca birinde çalışır (ShedLock, `orderCompletionScheduler`).
- Satıcı banlandığında iptaller hemen başlar (`BannedSellerOrderCancellationListener`); zamanlayıcı yarıda kalanları toplar. Çok satıcılı ve güvenli buluşma siparişleri bu yolla iptal edilmez. Yalnızca bir eylemi kısıtlayan yaptırım (ör. sohbet) satışları iptal etmez ([ayrıntı](aura-trust-safety-and-complaint-moderation.md)).

## 3. İptal

Yalnızca alıcı iptal edebilir; satıcının iptal yetkisi yoktur. Kod: [`OrderCancellationService`](../src/main/java/com/serhat/secondhand/order/application/OrderCancellationService.java).

Hepsi tek transaction'da:

1. [`OrderItemCompensationPlanner`](../src/main/java/com/serhat/secondhand/order/application/OrderItemCompensationPlanner.java) hangi kalemden kaç adet iptal edileceğini çıkarır. `orderItemIds` boşsa bütün sipariş, doluysa seçilen kalemler iptal edilir.
2. Her kalem için `OrderItemCancel` kaydı yazılır.
3. Stok geri verilir: önce PostgreSQL, commit'ten sonra Redis. Araç ve emlak ilanlarında stok geri verilmez.
4. [Escrow](escrow-lifecycle-and-state-machine.md) kaydı kapanır, para alıcının cüzdanına döner. Bu adım hata verirse her şey geri alınır ve `REFUND_FAILED` döner.
5. Bütün kalemler iptal edildiyse sipariş `CANCELLED` olur. Kısmi iptalde durum değişmez, `paymentStatus` `PARTIALLY_REFUNDED` olur.

Sistem iptalleri de aynı yoldan geçer; yalnızca nedeni (`OrderCancellationCause`) ve kullanıcıya giden mesaj değişir: `SHIP_DEADLINE_MISSED`, `MEETUP_EXPIRED`, `SELLER_RESTRICTED`.

Kargo ücreti yalnızca bütün kalemler iptal edilirse geri verilir.

## 4. İade

Yalnızca alıcı, teslimden sonraki 48 saat içinde (`REFUND_WINDOW_HOURS`). Kod: [`OrderRefundService`](../src/main/java/com/serhat/secondhand/order/application/OrderRefundService.java).

Adımlar iptaldekiyle aynıdır; kayıt `OrderItemRefund`, son durum `REFUNDED` olur. Kargo ücreti iadede geri verilmez.

## 5. Hata kodları

| Kod | Ne zaman |
| :--- | :--- |
| `ORDER_NOT_BELONG_TO_USER` | İşlemi yapan siparişin alıcısı değil. |
| `ORDER_CANNOT_BE_CANCELLED`, `ORDER_CANNOT_BE_REFUNDED` | Durum uygun değil. |
| `ORDER_ALREADY_COMPLETED` | Para satıcıya geçti; iptal ve iade kapalı. |
| `REFUND_TIME_EXPIRED` | 48 saat doldu. |
| `ORDER_ITEM_ALREADY_CANCELLED`, `ORDER_ITEM_ALREADY_REFUNDED` | Kalem daha önce işlendi. |
| `ORDER_ITEM_NOT_FOUND`, `ORDER_ITEM_NOT_BELONG_TO_ORDER` | Gönderilen kalem yanlış. |
| `REFUND_FAILED` | Escrow parayı geri veremedi; hiçbir değişiklik kaydedilmedi. |
| `ORDER_COMPLETION_ESCROW_RELEASE_FAILED` | Onayda para serbest bırakılamadı; sipariş tamamlanmadı. |

## 6. Kafka event'leri

İptal ve iade, `order_outbox_events` tablosu üzerinden `order.cancelled.v1` ve `order.refunded.v1` topic'lerine event gönderir. Projede bu event'leri dinleyen kod yoktur; stok ve para işleri yukarıdaki transaction'da biter.
