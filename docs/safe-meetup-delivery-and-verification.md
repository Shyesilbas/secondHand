# Güvenli buluşma

Alıcı ve satıcı yüz yüze buluşur, ama para yine platformda tutulur. Teslimatın kanıtı, alıcının satıcıya gösterdiği 6 haneli koddur. Kod: [`OrderMeetupService`](../src/main/java/com/serhat/secondhand/order/application/OrderMeetupService.java); siparişi tamamlama adımı `OrderCompletionService`'tedir.

## 1. Nasıl işler?

1. Alıcı ödemeyi yapar, para escrow'da bekler. Sipariş `MEETUP_PENDING` olur.
2. Buluşurlar, alıcı ürünü inceler.
3. Beğenirse uygulamadaki kodu ya da QR'ı satıcıya gösterir. **Beğenmezse kodu vermez ve siparişi iptal eder;** para cüzdanına döner.
4. Satıcı kodu girer. Sipariş `HANDOVER_CONFIRMED` olur ve artık iptal edilemez.
5. Alıcı ya da satıcı tamamlamayı onaylar, para satıcıya geçer. Kimse onaylamazsa 24 saat sonra sistem tamamlar.

```mermaid
stateDiagram-v2
    [*] --> MEETUP_PENDING: ödeme alındı
    MEETUP_PENDING --> HANDOVER_CONFIRMED: doğru kod
    MEETUP_PENDING --> VERIFICATION_LOCKED: 3 yanlış kod
    VERIFICATION_LOCKED --> MEETUP_PENDING: 15 dk sonraki ilk deneme
    VERIFICATION_LOCKED --> HANDOVER_CONFIRMED: yeni kod doğru
    HANDOVER_CONFIRMED --> COMPLETED: onay ya da 24 saat
    MEETUP_PENDING --> COMPLETED: alıcı kodsuz onayladı
    MEETUP_PENDING --> CANCELLED: alıcı ya da 7 gün
    VERIFICATION_LOCKED --> CANCELLED: alıcı ya da 7 gün
```

Alıcı gelmezse satıcı siparişi iptal edemez. Alıcı iptal etmezse sistem 7 gün sonra (`MEETUP_STALE_DAYS`) iptal eder ve stok geri açılır.

## 2. Endpoint'ler

Hepsi `/api/v1/orders` altındadır. Siparişin tarafı olmayan kullanıcı `NOT_AUTHORIZED_FOR_ORDER` alır.

| Endpoint | Kim | Ne yapar |
| :--- | :--- | :--- |
| `POST /{order-number}/verify-meetup` | Satıcı | Kodu doğrular. |
| `POST /{order-number}/confirm-handover-completion` | Alıcı ya da satıcı (`MEETUP_PENDING` iken yalnızca alıcı) | Siparişi tamamlar, parayı serbest bırakır. |
| `GET /{order-number}/qr-code` | Alıcı | Kodu içeren 250×250 PNG. |
| `POST /{order-number}/regenerate-meetup-code` | Alıcı | Yeni kod üretir. |

## 3. Kod kuralları

- Kod 5 dakika geçerlidir (`MEETUP_CODE_TTL_MINUTES`). Süresi dolan kod `MEETUP_CODE_EXPIRED` verir ve yanlış deneme sayılmaz.
- Yeni kod en erken 30 saniyede bir üretilebilir (`MEETUP_CODE_RENEWAL_WAIT_SECONDS`, hata `RATE_LIMIT_EXCEEDED`).
- Yanlış kod `MEETUP_VERIFICATION_FAILED` ve kalan deneme sayısını döner. Üçüncü yanlışta (`MEETUP_CODE_MAX_ATTEMPTS`) sipariş 15 dakika (`MEETUP_CODE_LOCK_MINUTES`) kilitlenir (`VERIFICATION_LOCKED`). Durum kendiliğinden açılmaz; süre dolduktan sonraki ilk denemede `MEETUP_PENDING`'e döner.
- QR yalnızca 6 haneli kodu içerir; içinde bağlantı ya da imza yoktur.

## 4. Bilinen sınırlar

- Alıcı kodu yenilerse kilit hemen kalkar. Kilit, satıcının tek başına tahmin yürütmesini engeller; alıcıyla birlikte hareket eden bir satıcıyı durdurmaz.
- Doğrulama SHA-256 hash'i ile yapılır, ama kod alıcıya tekrar gösterilebilsin diye `meetup_verification_code` kolonunda açık metin olarak da durur. Veritabanını okuyabilen biri kodu görür.
