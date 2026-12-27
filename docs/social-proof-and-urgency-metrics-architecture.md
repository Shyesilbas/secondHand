# İlgi sayaçları

İlan sayfasındaki "X kişinin sepetinde", "Son 24 saatte X kişi inceledi", favori sayısı ve checkout geri sayımının nereden geldiğini anlatır.

| Sayaç | Nerede tutulur | Süre |
| :--- | :--- | :--- |
| Son 24 saatte inceleyen | Redis `v4:listing:active_viewers:{listingId}` | Son 24 saat |
| Sepetinde olan | Redis `v4:cart:in_cart_users:{listingId}` | Sepetten çıkana kadar; hareket olmazsa 7 gün |
| Favori | PostgreSQL `favorites` | — |
| Geri sayım | Redis stok ayırma kaydı | 15 dakika |

İlk üçü tek istekle gelir: `GET /api/v1/listings/{id}/social-proof` (giriş gerekmez).

```json
{ "viewsLast24Hours": 12, "inCartCount": 3, "favoriteCount": 18 }
```

## 1. İnceleyen sayısı

İlan açılınca frontend `POST /api/v1/listings/{id}/view` çağırır; kayıt arka planda yapılır ([`ListingViewService`](../src/main/java/com/serhat/secondhand/listing/application/common/ListingViewService.java)).

- **Kişi sayılır, tıklama değil.** Aynı kişi gün içinde 50 kez girse de 1 sayılır.
- Giriş yapmış kullanıcı id'siyle, ziyaretçi IP hash'iyle tanınır. Aynı ağdaki ziyaretçiler tek kişi görünür.
- Client'ın gönderdiği `sessionId` kimlik sayılmaz; her istekte yenisini gönderen biri sayıyı şişirebilirdi.
- Satıcının kendi ilanına bakması sayılmaz.

Satıcı panelindeki görüntülenme istatistiği ayrıdır: `listing_views` tablosuna kişi ve ilan başına saatte en çok bir satır yazılır.

## 2. Sepetinde olan sayısı

[`CartSocialMetricService`](../src/main/java/com/serhat/secondhand/cart/application/CartSocialMetricService.java) ilanı sepetine ekleyen farklı kullanıcıları sayar; adet önemli değildir. Sepete eklemek stok ayırmaz, bu sayı stoktan bağımsızdır.

## 3. Favori sayısı

Cache kullanılmaz. Liste ekranlarında bütün ilanların sayısı tek sorguyla okunur ([`ListingSocialProofService`](../src/main/java/com/serhat/secondhand/listing/application/common/ListingSocialProofService.java)). İnceleyen ve sepet sayıları da listede toplu okunur.

## 4. Checkout geri sayımı

`CheckoutPage` açılınca `POST /api/checkout/initiate` ürünleri 15 dakikalığına ayırır ve kalan süreyi döner:

```json
{ "reserved": { "<listingId>": 1 }, "remainingTtlSeconds": 540 }
```

- Sayfayı yenilemek süreyi başa almaz ([stok ayırma](stock-reservation-and-reconciliation.md#21-ayırma)).
- Cevap gelene kadar sayaç `sessionStorage`'daki bitiş zamanından devam eder.
- Ürün ayrılamazsa hata ve "yeniden dene" görünür. Ödeme düğmesi kapanmaz; ödeme sırasında stok yeniden denenir, yoksa sipariş reddedilir.

## 5. Ekranda

- Kartlar ayrı istek atmaz; sayılar liste cevabındaki `socialProof` alanından gelir.
- İlan detayı [`useActiveReservationCount`](../secondhand-frontend/src/cart/hooks/useActiveReservationCount.js) ile okur ve 10 dakikada bir yeniler. Önce sepet, sonra inceleyen satırı görünür; ilan sahibi görmez.

## 6. Bilinen sınırlar

- Redis verisi silinirse inceleyen ve sepet sayıları sıfırdan başlar.
- Redis'e ulaşılamazsa bu iki sayı 0 görünür, sayfa bozulmaz.
