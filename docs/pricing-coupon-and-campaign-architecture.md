# Fiyat, kupon ve kampanya

Sepetteki tutarın nasıl hesaplandığını anlatır. Kampanyayı satıcı açar, kuponu platform verir, teklif ise tek bir satırın fiyatını değiştirir.

Modül özetleri: [pricing](../src/main/java/com/serhat/secondhand/pricing/README.md) · [coupon](../src/main/java/com/serhat/secondhand/coupon/README.md) · [campaign](../src/main/java/com/serhat/secondhand/campaign/README.md)

## 1. Kim ne yapar?

| Sınıf | Görevi |
| :--- | :--- |
| `CheckoutPricingContextFactory` | Sepeti ve teklifi okur, fiyat isteğini hazırlar. Checkout ve ödeme doğrulama mesajı aynı sonucu kullanır. |
| `PricingService` | Satıcıların aktif kampanyalarını yükler, hesaplatır, kuponu kontrol eder. |
| [`PriceCalculationEngine`](../src/main/java/com/serhat/secondhand/pricing/engine/PriceCalculationEngine.java) | Yalnızca hesap yapar; veritabanına gitmez. |

Fiyat iki kez hesaplanır: önce kuponsuz (kupon alt sınırı buna bakar), kupon geçerliyse bir kez de kuponla. Bütün tutarlar 2 haneye `HALF_UP` yuvarlanır.

## 2. Hesaplama sırası

1. **Satır fiyatı:** fiyat × adet. Teklif varsa yalnızca o ilanın satırı teklifin adedini ve toplamını alır.
2. **Kampanya:** Her satıra satıcının en çok indirim veren tek kampanyası uygulanır; kampanyalar birleşmez. Teklif satırına uygulanmaz. `minQuantity` varsa kampanyaya giren satırların toplam adedi buna ulaşmalıdır.
3. **Kupon:** Kampanya sonrası tutar üzerinden hesaplanır, uygun satırlara orantılı dağıtılır, kuruş farkı son satıra yazılır.

Araç ve emlak ilanlarına kampanya da kupon da uygulanmaz (`DiscountEligibility`). Frontend bunu `/api/v1/enums/all` içindeki `discountable` alanından okur.

**İndirimi kim öder?** Kampanya satıcının kazancını düşürür. Kuponu platform öder: satıcı kampanya sonrası tutarın tamamını alır, komisyon da bu tutardan hesaplanır ([escrow](escrow-lifecycle-and-state-machine.md)).

İlan kartlarındaki `campaignPrice` aynı kuralla hesaplanır, yalnız `minQuantity` 1'den büyük kampanyalar kartta gösterilmez.

## 3. Kupon

| Alan ([`Coupon`](../src/main/java/com/serhat/secondhand/coupon/entity/Coupon.java)) | Anlamı |
| :--- | :--- |
| `discountKind` | `ORDER_*`: tüm uygun satırlar. `TYPE_*`: yalnız `eligibleTypes`. `THRESHOLD_*`: ara toplam `minSubtotal`'a ulaşınca. Sonu `PERCENT` ya da `FIXED`. |
| `value`, `maxDiscount` | İndirim ve üst sınırı |
| `audience` | `ALL_USERS`, `USER_ID_LIST`, `NEVER_ORDERED_FIRST_ORDER` (ödenmiş siparişi olmayan alıcı) |
| `usageLimitGlobal`, `usageLimitPerUser` | Toplam ve kişi başı kullanım sınırı |
| `active`, `startsAt`, `endsAt` | Geçerlilik |

**Önizleme ile checkout farklı davranır:**

| | Geçersiz kupon |
| :--- | :--- |
| Önizleme (`POST /api/v1/coupons/preview`) | Kuponsuz fiyat döner, `couponCode` boş gelir. |
| Checkout (`priceCartForCheckout`) | Hata döner: `COUPON_NOT_FOUND`, `COUPON_INACTIVE`, `COUPON_EXPIRED`, `COUPON_USAGE_LIMIT_REACHED`, `COUPON_NOT_APPLICABLE`. |

**Kullanım sınırı aynı anda gelen isteklerde nasıl korunur?** ([`CouponService.redeem`](../src/main/java/com/serhat/secondhand/coupon/application/CouponService.java))

1. Kupon satırı veritabanında kilitlenir.
2. Redis sayaçları (`v4:coupon:usage:global:{CODE}`, `v4:coupon:usage:user:{CODE}:{userId}`, 30 gün) tek script'le kontrol edilip artırılır.
3. Sınırlar veritabanındaki kullanım kayıtlarına göre bir kez daha kontrol edilir ve `coupon_redemptions` satırı yazılır.
4. Checkout geri alınırsa sayaçlar da geri azaltılır.

Redis kapalıysa karar veritabanı kontrolüne kalır. Kullanım kaydı toplam indirimi `discount_amount` olarak saklar; Kuponlarım sayfasındaki tasarruf bundan toplanır.

## 4. Kampanya

- Tür `PERCENT` (en çok 100) ya da `FIXED`. İndirim birim fiyatı geçemez.
- **Kapsam:** ilan seçildiyse yalnız o ilanlar; ilan tipi seçildiyse o tipteki bütün ilanlar (sonradan açılanlar dahil); ikisi de boşsa satıcının uygun bütün ilanları. `applyToFutureListings` ilan seçilmiş bir kampanyayı genişletmez.
- Süresi geçen kampanya hemen uygulanmaz olur. `CampaignScheduler` 10 dakikada bir (`app.campaign.scheduler-deactivate-fixed-delay-ms`) bunları pasife çeker. Silme kalıcı değildir (`deletedAt`).
- Hatalar: `CAMPAIGN_INVALID`, `CAMPAIGN_EXPIRED`, `CAMPAIGN_NOT_ALLOWED_FOR_TYPE`, `CAMPAIGN_NOT_OWNED`.
- Sipariş kalemi kampanyanın adını ve indirimini kopyalar; kampanya sonradan değişse de eski siparişler değişmez.

> `loadActiveCampaignsForSellers` checkout transaction'ı içinde çalışır. Yüklenen kampanyaya yeni bir koleksiyon atamayın; Hibernate bunu değişiklik sayar ve satırları silip yeniden ekler.

## 5. API

| Endpoint | Kim | Ne yapar |
| :--- | :--- | :--- |
| `GET /api/v1/campaigns/active?sellerIds=` | Giriş yapmış kullanıcı | Satıcıların aktif kampanyaları |
| `GET`, `POST /api/v1/seller/campaigns` · `PUT`, `DELETE /api/v1/seller/campaigns/{id}` | Satıcı, kendi kampanyaları | Kampanya yönetimi |
| `POST /api/v1/coupons/preview` | Giriş yapmış kullanıcı | Kuponlu fiyat önizlemesi |
| `GET /api/v1/coupons/active` · `GET /api/v1/coupons/redemptions` | Giriş yapmış kullanıcı | Kullanılabilir kuponlar, geçmiş |
| `GET`, `POST /api/v1/admin/coupons` · `PUT /api/v1/admin/coupons/{id}` · `GET /api/v1/admin/coupons/audience-stats` | `ADMIN` | Kupon yönetimi |
