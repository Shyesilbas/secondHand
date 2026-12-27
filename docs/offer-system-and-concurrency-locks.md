# Teklif sistemi

Alıcı bir ilana fiyat teklifi verir, satıcı kabul eder, reddeder ya da karşı teklif yapar. Bu belge kuralları ve aynı anda gelen işlemlerin nasıl ayrıştırıldığını anlatır. Modül özeti: [offer/README.md](../src/main/java/com/serhat/secondhand/offer/README.md).

## 1. Durumlar

```mermaid
stateDiagram-v2
    [*] --> PENDING: teklif ya da karşı teklif
    PENDING --> ACCEPTED: karşı taraf kabul etti
    PENDING --> REJECTED: ret ya da karşı teklif
    PENDING --> EXPIRED: yanıt süresi doldu
    ACCEPTED --> COMPLETED: alıcı ödedi
    ACCEPTED --> EXPIRED: ödeme süresi doldu
```

| Süre | Ayar | Varsayılan |
| :--- | :--- | :--- |
| Yanıt verme | `app.offer.expiration-hours` | 24 saat |
| Kabulden sonra ödeme | `app.offer.accepted-payment-hours` | 24 saat |

İkisi de teklifin `expiresAt` alanında tutulur; kabul edilince alan ödeme süresine göre yeniden yazılır.

## 2. Kurallar

- Araç ve emlak ilanlarına, aktif olmayan ilanlara ve kendi ilanına teklif verilemez. Adet stoktan fazla olamaz.
- Teklife yalnızca karşı taraf cevap verir. Alıcının teklifini satıcı, satıcının karşı teklifini alıcı yanıtlar (`createdBy` alanı).
- Karşı teklif önceki teklifi `REJECTED` yapar ve yeni teklifi ona bağlar (`parentOffer`). Pazarlığın geçmişi bu zincirdir.
- Bir ilanın aynı anda tek kabul edilmiş teklifi olur.

| Endpoint | Kim |
| :--- | :--- |
| `POST /api/v1/offers` | Alıcı (`listingId`, `quantity`, `totalPrice`) |
| `GET /api/v1/offers/{offer-id}` | Alıcı ya da satıcı |
| `POST /api/v1/offers/{offer-id}/accept`, `/reject`, `/counter` | Cevap sırası kimdeyse |

## 3. Kabul

[`OfferService.accept`](../src/main/java/com/serhat/secondhand/offer/application/OfferService.java):

1. Süre ve durum kontrol edilir.
2. İlan satırı kilitlenir. Satıcı iki teklifi aynı anda kabul ederse istekler sıraya girer; ikincisi ilk kabulü görür ve `OFFER_ALREADY_ACCEPTED_FOR_LISTING` alır.
3. Teklif adedi alıcı adına Redis stoğundan ayrılır. Yetmezse teklif `PENDING` kalır.
4. Teklif `ACCEPTED` olur. Aynı teklife aynı anda başka bir yazma geldiyse `@Version` bunu yakalar (409 `CONCURRENT_MODIFICATION`) ve ayrılan stok geri verilir.

### Stok nasıl tutulur?

[`OfferStockHoldService`](../src/main/java/com/serhat/secondhand/offer/application/OfferStockHoldService.java) ayrı bir kayıt açmaz; alıcının normal checkout ayırmasını (`v4:inventory:reservation:{userId}:{listingId}`) ödeme süresi kadar uzun tutar.

- Ürün ödeme süresi boyunca başkasına satılmaz.
- Alıcı checkout'a gelince aynı adet ikinci kez düşülmez.
- Başarısız checkout bu ayırmayı silmez; alıcı yeniden deneyebilir.

## 4. Teklifle ödeme

1. Alıcı checkout isteğinde `offerId` gönderir. Teklif ona ait, `ACCEPTED` ve süresi geçmemiş olmalıdır.
2. İlanın satırı teklifin adedi ve toplam fiyatıyla hesaplanır, kampanya uygulanmaz ([fiyat belgesi](pricing-coupon-and-campaign-architecture.md#2-hesaplama-sırası)).
3. Ödemeden sonra teklif koşullu bir `UPDATE` ile `COMPLETED` yapılır. Aynı teklifle iki checkout aynı anda gelirse ikincisi `OFFER_CONCURRENT_MODIFICATION` alır ve ödemesi geri alınır.

## 5. Süre dolması

[`OfferScheduler`](../src/main/java/com/serhat/secondhand/offer/scheduler/OfferScheduler.java) dakikada bir (`app.offer.scheduler-cron`) süresi geçen teklifleri `EXPIRED` yapar ve ayrılan stoğu bırakır. Zamanlayıcıdan önce bir işlem gelirse teklif o anda düşer ve kullanıcı `OFFER_EXPIRED` görür. Alıcı tam o sırada ödediyse teklif `COMPLETED` kalır.

Her adımda ilgili tarafa uygulama içi [bildirim](notification-feed-and-broadcast-architecture.md) gider.

## 6. Hata kodları

| Kod | Ne zaman |
| :--- | :--- |
| `LISTING_NOT_ACTIVE`, `LISTING_TYPE_NOT_ALLOWED`, `SELF_OFFER_NOT_ALLOWED` | Bu ilana teklif verilemez. |
| `INVALID_QUANTITY`, `INVALID_TOTAL_PRICE`, `OFFER_QUANTITY_EXCEEDS_STOCK` | Adet ya da fiyat geçersiz. |
| `OFFER_NOT_FOUND` | Teklif yok ya da bu alıcıya ait değil. |
| `OFFER_NOT_ALLOWED` | Teklifin tarafı değilsiniz ya da sıra sizde değil. |
| `OFFER_NOT_PENDING`, `OFFER_NOT_ACCEPTED`, `OFFER_EXPIRED` | Durum bu işleme uygun değil. |
| `OFFER_ALREADY_ACCEPTED_FOR_LISTING` | İlanın kabul edilmiş başka teklifi var. |
| `OFFER_CONCURRENT_MODIFICATION`, `CONCURRENT_MODIFICATION` | Aynı anda iki işlem geldi. |
| `INVENTORY_INSUFFICIENT_STOCK` | Kabulde stok yetmedi. |
| `OFFER_STOCK_HOLD_FAILED` | Redis'e yazılamadı; tekrar denenebilir. |

## 7. Bilinen sınırlar

- Süre dolunca alıcının o ilandaki bütün ayırması bırakılır; aynı ilan için sepetinden ayırdığı adet de gider.
- Bırakma sırasında Redis hata verirse adet, ayırma süresi dolunca stoğa döner.
