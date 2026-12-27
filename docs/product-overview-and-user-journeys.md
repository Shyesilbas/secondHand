# Ürün: Kim Ne Yapabilir

Platformu kullanıcı gözünden anlatır. Teknik ayrıntı her bölümün linkindedir.

## Roller

| Rol | Yapabildikleri |
| :--- | :--- |
| Ziyaretçi | İlanları ve satıcı profillerini gezer, arar, filtreler; forumu okur |
| Kullanıcı | Aynı hesapla hem alır hem satar |
| Admin | Ayrı bir hesapla ayrı bir panelden girer; şikayet, yardım talebi, kupon, ilan ve kullanıcıları yönetir ([admin paneli](admin-panel-identity-and-task-management.md)) |

İki üyelik planı vardır: `FREE` ve `PREMIUM`. Premium daha çok Aura sorusu ve vitrin hakkı verir.

## Satmak

1. Satıcı kategori seçip ilan açar: araç, elektronik, emlak, kitap, giyim veya spor. Form seçilen kategoriye göre değişir ([katalog](catalog-and-category-polymorphism.md)).
2. İsterse ilanı ücretli vitrinle öne çıkarır veya kendi ürünlerine indirim kampanyası açar.
3. Gelen teklifi kabul eder, reddeder ya da karşı teklif verir.
4. Kargolu siparişi 72 saat içinde gönderir. Göndermezse sipariş iptal olur, para alıcıya döner.
5. Sipariş tamamlanınca kazancı cüzdanına geçer.

## Satın almak

1. Alıcı ürünü arar, favoriler, karşılaştırır veya Aura'ya sorar ([Aura](aura-ai-and-context-architecture.md)).
2. Ödemeye geçince ürün 15 dakika ona ayrılır ([stok](stock-reservation-and-reconciliation.md)).
3. Adres, teslimat, ödeme ve kupon seçilir; e-postayla gelen kod girilir. Sepette birden çok satıcı varsa her biri için ayrı sipariş açılır ([checkout](checkout-pipeline-and-distributed-transaction-flow.md)).
4. Para satıcıya gitmez, sipariş tamamlanana kadar bekletilir ([escrow](escrow-lifecycle-and-state-machine.md)).
5. Alıcı teslimatı onaylar. Onaylamazsa kargoda teslimden 72 saat sonra sipariş kendiliğinden tamamlanır.
6. Tamamlanan siparişten sonra satıcıyı değerlendirir.

**İptal:** sipariş hazırlanmaya başlamadan ya da buluşma gerçekleşmeden yapılabilir. **İade:** teslimden sonraki 48 saat içinde, para satıcıya geçmeden istenebilir. İkisi de ürün ürün yapılabilir ([sipariş](order-lifecycle-and-compensation-management.md)).

## Teslimat

- **Kargo:** satıcı gönderir, alıcı takip eder.
- **Güvenli buluşma:** taraflar yüz yüze görüşür. Alıcı kodunu veya QR'ını gösterir, satıcı girer. 3 yanlış denemede giriş 15 dakika kilitlenir. Doğrulamadan 24 saat sonra sipariş tamamlanır ([güvenli buluşma](safe-meetup-delivery-and-verification.md)).

## İndirimler

| | Kim tanımlar | Kim öder |
| :--- | :--- | :--- |
| Kampanya | Satıcı, kendi ilanları için | Satıcı: kazancı azalır |
| Kupon | Admin | Platform: satıcı kuponsuz tutarı alır |

Araç ve emlak indirime ve kupona dahil değildir. İadede alıcıya kendi ödediği tutar döner, kupon payı dönmez ([fiyatlama](pricing-coupon-and-campaign-architecture.md)).

## Teklif

Alıcı fiyat önerir; satıcı kabul eder, reddeder veya karşı teklif verir. Kabul edilen teklif, ödeme süresi boyunca ürünü alıcıya ayırır. Süre dolarsa ürün yeniden satışa döner ([teklif](offer-system-and-concurrency-locks.md)).

## İletişim ve güven

- Sohbet ve bildirimler anlık gelir; e-postalar uygulamadaki `/inbox` sayfasındadır.
- Kullanıcılar birbirini engelleyebilir ve şikayet edebilir. Şikayetler incelenir, yaptırıma itiraz edilebilir ([şikayetler](aura-trust-safety-and-complaint-moderation.md)).
- Kullanıcı güvenlik sayfasında girişlerini ve cihazlarını görür, tüm oturumları kapatabilir ([oturumlar](auth-jwt-and-security-architecture.md)).
