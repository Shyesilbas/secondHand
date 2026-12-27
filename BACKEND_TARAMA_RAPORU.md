# Backend tarama raporu

Tarih: 2026-12-27. Kapsam: `src/main/java/com/serhat/secondhand` (1207 dosya, 78.753 satır), Flyway migration'ları, dev veritabanı şeması (salt okunur) ve frontend'in çağırdığı endpoint listesi.

Bu taramada kod değiştirilmedi. Yollar aksi yazılmadıkça `src/main/java/com/serhat/secondhand/` altındadır.

**Kanıt işaretleri**

- **[Ç]** Çalıştırıldı: projenin geçici bir kopyasında, ayrı bir PostgreSQL ve Redis üzerinde hata yeniden üretildi.
- **[O]** Okundu: koddan görüldü, çalıştırılmadı. Düzeltmeden önce testle göstermek gerekir.

**Büyüklük:** K = birkaç satır ya da tek dosya, O = birkaç dosya, B = modül çapında.

---

## 1. Özet

Temel sağlam. Controller'lar repository'ye dokunmuyor, stok rezervasyonu ve mutabakatı iyi kurulmuş, complaint ve support modülleri düzgün ayrılmış, 1024 unit test geçiyor. Sorunlar dört yerde toplanıyor:

1. **Hata dönüşü ile transaction uyuşmuyor.** Servisler `Result.error` döndürüyor, ama Spring bunu hata saymadığı için transaction commit oluyor. Geçersiz ilan güncellemesi bu yüzden veritabanına yazılıyor. Aynı kökün tersi de var: transaction içinde yakalanan veritabanı hatası 500'e dönüşüyor.
2. **Kimlik e-postaya bağlı.** Refresh token kullanıcıyı e-postadan buluyor. E-posta değişince token başka bir hesaba geçebiliyor.
3. **Aynı iş birkaç yerde yazılmış.** Üç outbox kopyası, üç tutar dağıtma hesabı, yedi admin arama sorgusu, dört after-commit bloğu.
4. **Modül sınırları gevşek.** `core` iş modüllerine bağlı, yaklaşık 30 modül çifti birbirine karşılıklı bağlı, `User` entity'si her şeye bağlanıyor.

---

## 2. Önce düzeltilmesi gerekenler

| # | Sorun | Etki | Kanıt | Büyüklük |
|---|---|---|---|---|
| 2.1 | E-posta değişince eski refresh token başkasının hesabını açıyor | Hesap ele geçirme | [Ç] | K |
| 2.2 | Reddedilen ilan güncellemesi yine de kaydediliyor | Bozuk veri | [Ç] | O |
| 2.3 | Admin token hırsızlığı algılansa da oturum iptal edilmiyor | Güvenlik | [Ç] | K |
| 2.4 | Taslak, pasif ve silinmiş ilanlar herkese açık | Gizlilik | [Ç] | O |
| 2.5 | Yanlış şifreyle yapılan deneme "şifre değişti" diye kaydediliyor | Yanlış güvenlik kaydı ve maili | [Ç] | K |
| 2.6 | Takipçilere yeni ilan bildirimi hiç gitmiyor | Özellik çalışmıyor | [Ç] | K |
| 2.7 | Favoriye ikinci kez ekleme 500 dönüyor | Kullanıcı hatası | [Ç] | K |
| 2.8 | Favori listesi toplam tutarı beğeni sayısıyla çarpılıyor | Yanlış fiyat | [Ç] | K |
| 2.9 | Alıcı panelinde uydurma kampanya ve tasarruf verisi | Yanıltıcı bilgi | [O] | K |
| 2.10 | Admin, satılmış veya silinmiş ilanı pasife çekip geri açılabilir yapıyor | Bozuk ilan durumu | [O] | K |

### 2.1 Refresh token hesap değiştiriyor [Ç] **(düzeltildi, 2026-12-27)**

- **Yer:** `auth/application/LoginService.java:123-168`, `user/application/UserService.java:117-134`
- **Neden:** Token'ın `subject` alanı e-posta. Yenilemede kullanıcı bu e-postayla aranıyor ve token satırındaki kullanıcıyla karşılaştırılmıyor. `updateEmail` yeni adresi doğrulamıyor ve eski token'ları iptal etmiyor.
- **Senaryo:** Biri `ali@x` ile hesap açar, refresh token alır, e-postasını değiştirir. Gerçek Ali aynı adresle kaydolursa eski token Ali'nin hesabı için access token üretir. Testte 2 numaralı kullanıcının token'ı 3 numaralı kullanıcının oturumunu açtı. Pencere, token ömrü kadar: 7 gün, "beni hatırla" ile 30 gün.
- **Not:** Frontend `PUT /api/v1/users/email` endpoint'ini şu an çağırmıyor, ama endpoint açık. Normal kullanıcı da e-postasını değiştirirse token'ını yenileyemez ve oturumu düşer.
- **Düzeltme:** Kullanıcıyı token satırından al (`oldRefreshToken.getUser()`), kimliği eşleştir. E-posta değişiminde tüm token'ları iptal et ve yeni adresi kodla doğrula.
- **Sonradan:** `PUT /users/email` kullanılmayan endpoint'lerle birlikte silindi (bölüm 7); e-posta değiştirmenin API'si kalmadı. Yeniden eklenirse yeni adres önce kodla doğrulanmalı.
- **Açık kalan:** Doğrulanmamış bir hesabın adresiyle Google'dan giren kişi de o hesaba giriyor (`OAuth2LoginSuccessHandler:59`) [O].

### 2.2 Geçersiz güncelleme kaydediliyor [Ç] **(düzeltildi, 2026-12-27)**

- **Yer:** `listing/application/category/AbstractListingService.java:237-262`, ayrıca Vehicle, RealEstate ve Books servislerindeki kopyalar
- **Neden:** Sıra şöyle: stok güncelle, entity'yi değiştir, sonra doğrula. Doğrulama `Result.error` dönünce transaction commit oluyor ve Hibernate değişen entity'yi yazıyor.
- **Test:** `pageCount = -5` ve geçersiz ISBN ile güncelleme `BOOK_PAGE_COUNT_INVALID` döndü. Veritabanında başlık, fiyat, sayfa sayısı `-5`, ISBN `123` ve stok `7` kayıtlıydı.
- **Düzeltme:** Kısa yol, hata dönüşünde `setRollbackOnly()`. Kalıcı yol, 5.1'deki ortak kural (uygulandı).

### 2.3 Admin oturum ailesi iptal edilmiyor [Ç] **(düzeltildi, 2026-12-27)**

- **Yer:** `admin/application/AdminAuthService.java:73-104`
- **Neden:** Kullanılmış token tekrar gelince `revokeFamily` çalışıyor, ardından exception atılıyor ve iptal geri alınıyor. Müşteri tarafında aynı sorun `noRollbackFor` ile çözülmüş (`LoginService.java:121`), admin tarafına taşınmamış. `docs/admin-panel-identity-and-task-management.md:70` ailenin iptal edildiğini söylüyor.
- **Test:** Tekrar kullanımdan sonra ailedeki diğer token `ACTIVE` kaldı ve yeni oturum üretebildi.
- **Düzeltme:** `noRollbackFor` ekle, müşteri akışındaki `claimForRotation` kontrolünü admin'e de getir.

### 2.4 Yayında olmayan ilanlar görünüyor [Ç] **(düzeltildi, 2026-12-27)**

- **Yer:** `listing/api/` altındaki `Sports`, `Electronic`, `Clothing`, `RealEstate` controller'larında `GET /{id}` girişsiz açık; `Books` ve `Vehicle` giriş istiyor ama durumu denetlemiyor.
- **Test:** `DRAFT`, `INACTIVE` ve `DELETED` ilanlar için `/sports/{id}` girişsiz 200, `/books/{id}` başka bir kullanıcıya 200 döndü. Aynı ilanlarda `/listings/{id}` doğru şekilde 404 verdi. Diğer kategoriler aynı `findById` yolunu kullanıyor [O].
- **Ek:** Marka ve tip listeleri durum kontrolünü atlıyordu, düzeltildi. Kategori bazlı `/filter` durumu zaten süzüyor (`FilterHelper.initializeFilter`; ilk yazımda yanlış belirtilmişti). Bu uçlarda engellenen satıcı hâlâ süzülmüyor. Frontend hiçbirini çağırmıyor.
- **Düzeltme:** Detayı `ListingQueryService` görünürlük kontrolünden geçir, kullanılmayan `/filter` endpoint'lerini sil.

### 2.5 Şifre denetim kaydı yanlış [Ç] **(düzeltildi, 2026-12-27)**

- **Yer:** `core/audit/aspect/AuditAspect.java:122-134`
- **Neden:** Aspect, exception yoksa başarılı sayıyor. `changePassword` yanlış şifrede `Result.error` döndürüyor.
- **Sonuç:** Kayıt `PASSWORD_CHANGE_SUCCESS` oluyor ve kullanıcıya "şifren değişti" maili gidiyor [mail kısmı O]. Üç metotta da `userId` hiç doldurulmuyor (74-75 ve 111-112 boş `if`), bu yüzden kullanıcı numarasıyla arama bu kayıtları bulmuyor.
- **Yapılan:** Aspect artık dönen `Result.error`'ı hata sayıyor; şifre değişimi ve çıkışta kullanıcı numarası yazılıyor. Giriş kaydında numara hâlâ boş, yalnızca e-posta var.

### 2.6 Takipçi bildirimi çalışmıyor [Ç] **(düzeltildi, 2026-12-27)**

- **Yer:** `follow/application/SellerFollowService.java:201`, `follow/application/NewListingNotificationListener.java`
- **Neden:** Olay entity taşıyor. Asenkron thread'de `seller.getName()` oturum kapandığı için `LazyInitializationException` veriyor. Hata yalnızca loga düşüyor.
- **Düzeltme:** Olayda sadece `listingId` taşı, listener veriyi kendi sorgusuyla çeksin. Gereksiz ikinci `@Async` kalksın.
- **Ek:** E-posta kuyruğa yazılamazsa uygulama içi bildirim de atlanıyordu, ikisi ayrıldı.

### 2.7 Favoriye tekrar ekleme 500 [Ç] **(düzeltildi, 2026-12-27)**

- **Yer:** `favorite/application/FavoriteService.java:92-96`
- **Neden:** Benzersizlik hatası transaction içinde yakalanıyor, transaction zaten geri alınacak diye işaretlenmiş oluyor ve commit sırasında `UnexpectedRollbackException` çıkıyor.
- **Aynı kalıp, yalnızca eşzamanlı istekte [O]:** `CartService.java:135`, `ReviewService.java:77`, `FavoriteListService.java:207` ve `:270`.
- **Düzeltme:** Önce varlık kontrolü ya da `INSERT ... ON CONFLICT DO NOTHING`. Yarış durumunu servis dışında 409'a çevir.
- **Sonuç:** Beş yer de düzeltildi. Sekiz eşzamanlı favori isteğinde bir 200, yedi 409 dönüyor. `ALREADY_FAVORITED` artık 400 değil 409.

### 2.8 Liste toplamı yanlış [Ç] **(düzeltildi, 2026-12-27)**

- **Yer:** `favoritelist/repository/FavoriteListRepository.java:22-98` (aynı sorgu üç kez)
- **Test:** 100 ve 200 TL'lik iki ürün, üç beğeni: beklenen 300, dönen 900.
- **Düzeltme:** Beğeni sayısını alt sorguyla al, sorguyu tek yerde tut.

### 2.9 Uydurma panel verisi [O] **(düzeltildi, 2026-12-27)**

- **Yer:** `dashboard/application/DashboardService.java:268-269` ve `:326-347`
- Aktif her favori, eski ve yeni fiyat aynı olsa da "Fırsat Ürünü, %10" diye dönüyor. Alıcı paneli bunları kampanyalı ilan olarak gösteriyor (`PriceDropWatchlist.jsx`).
- `totalSavings`, harcamanın sabit %18'i. Panel bu alanı şu an göstermiyor.
- **Düzeltme:** Fiyat geçmişi ve gerçek kampanyadan hesapla, yoksa bölümü kaldır.
- **Sonuç:** Bölüm yalnızca o an kampanyada olan favorileri, gerçek kampanya fiyatıyla gösteriyor. `totalSavings` API'den kaldırıldı.

### 2.10 Admin pasife alma durum kurallarını atlıyor [O] **(düzeltildi, 2026-12-27)**

- **Yer:** `admin/application/AdminListingService.java:116-128`
- `setStatus(INACTIVE)` doğrudan yazılıyor. `SOLD` veya `DELETED` ilan da `INACTIVE` olur ve satıcı onu yeniden yayına alabilir. `ListingModerationService.suspend` ise doğru kontrolü ve cache temizliğini yapıyor.
- **Düzeltme:** `ListingModerationService.suspend` kullan.

### Diğer doğrulanmış veya net hatalar

**Durum (2026-12-27):** 13 satır düzeltildi, biri (kargo göndericisi) hata çıkmadı. Her düzeltmenin, düzeltme geri alınınca kalan bir testi var. Gerçek veritabanıyla ölçülenler:

- Sekiz eşzamanlı istekte önce 3-4 ilan odası ve 4 direkt oda açılıyordu, şimdi birer oda açılıyor.
- Kampanya okumak artık satırları yeniden yazmıyor.
- Yanlış dosya türü 500 yerine 400 (`IMAGE_TYPE_NOT_ALLOWED`) dönüyor.
- "Tüm oturumları kapat" sonrası eski access token 200 yerine 401 alıyor.

Daha önce açılmış kopya sohbet odaları silinmedi: yeni istekler en eski odayı açar, kopyalar sohbet listesinde kalır.

| Yer | Sorun | Kanıt |
|---|---|---|
| `campaign/application/CampaignService.java:159-168` | **(düzeltildi)** Kampanya okumak, yazma transaction'ı içinde `campaign_eligible_types` satırlarını silip yeniden ekliyor. Checkout ve kupon önizleme bu yoldan geçiyor. | [Ç] |
| `cloudinary/application/CloudinaryService.java:23-59` | **(düzeltildi)** Yanlış dosya türü 400 yerine 500 dönüyor, çünkü doğrulama hatası kendi `catch` bloğuna düşüyor. | [Ç] |
| `core/jwt/AuthenticationFilter.java:102-207` | **(düzeltildi)** `doFilter` `try` içinde. Filtre zincirinden hata çıkarsa girişsiz istek ikinci kez işleniyor. | [Ç] |
| `checkout/application/CheckoutOrchestrator.java:132` | **(düzeltildi)** `Result.error` parametreleri ters: hata kodu alanına cümle gidiyor. | [O] |
| `listing/.../PriceHistoryService.java:73-82` | **(düzeltildi)** Fiyat düşünce aynı kullanıcıya iki bildirim gidiyor (doğrudan çağrı ve `PriceDroppedEvent`). | [O] |
| `ai/memory/service/MemoryService.java:545` | **(düzeltildi)** `replace("ve", ",")` kelime içini de bölüyor: "vestel" → "stel". | [O] |
| `ai/memory/service/MemoryService.java:41` | **(düzeltildi)** "I am looking for a phone" cümlesi kullanıcı adı olarak kaydediliyor. | [O] |
| `ai/.../GeminiClient.java:212` | **(düzeltildi)** "Empty response from AI." başarılı yanıt sayılıyor ve yorum özeti olarak 3 gün cache'lenebiliyor. | [O] |
| `auth/application/PasswordService.java:80,181`, `LoginService.java:204` | **(düzeltildi)** Şifre değişimi ve "tüm oturumları kapat" access token'ı iptal etmiyor; 15 dakika daha çalışıyor. | [O] |
| `exchange/application/ExchangeRateService.java:55-64` | **(düzeltildi)** API anahtarı URL'de. Bağlantı hatası mesajı URL'yi loga yazabilir. | [O] |
| `order/application/OrderModificationService.java:85` | **(düzeltildi)** Sipariş adı değişince `order:completed` cache'i temizlenmiyor, eski ad 2 saat görünebilir. | [O] |
| `chat` modülü, `createOrGet*Chat` | **(düzeltildi)** Aynı iki kişi için eşzamanlı istek iki oda açabilir; tabloda benzersizlik kısıtı yok. | [O] |
| `shipping/application/ShippingServiceImpl.java:44` | **(hata değil)** Gönderici olarak siparişteki ilk ürünün satıcısı alınıyor. Checkout sepeti satıcı başına ayrı siparişe böler ve `OrderShippingPolicy` çok satıcılı siparişi reddeder, bu yüzden gönderici hep doğrudur. | [O] |
| `core/exception/GlobalExceptionHandler.java:44` | **(düzeltildi)** `(FieldError)` dönüşümü sınıf düzeyi doğrulamada hata verir. `sanitizeMessage` "at " içeren normal cümleleri de gizliyor. | [O] |

---

## 3. Tekrar eden iş

| Tekrar | Nerede | Öneri | Büyüklük |
|---|---|---|---|
| **Tutar dağıtma hesabı, 3 kez** (düzeltildi) | `EscrowService:372-418` ve `PaymentRequestFactory:163-208` aynı algoritma. `OrderItemCompensationPlanner:177-205` kuruş farkını son kaleme vermiyor, bu yüzden iade toplamı ödenenden sapabilir. | `OrderAmountAllocator` üçünün de tek kaynağı. Düzeltme: alıcıya geri ödenen para baştan beri doğruydu, çünkü escrow satırından okunuyordu. Sapan, iptal ve iade kayıtlarına yazılan tutardı | O |
| **Outbox, 3 kopya** (düzeltildi) | `order/outbox`, `payment/outbox`, `escrow`. Bekleme süreleri farklı: order sınırsız 2^n, payment en çok 300 sn, escrow en çok 300 sn. | Tek `OutboxWorker`, `OutboxEvent` ve `OutboxEventRepository`. Bekleme üçünde de 10 sn'den başlayıp 5 dk'da duruyor. Üç tablo duruyor: birleştirmek veri taşıma ister, karar bekleyen sipariş outbox'ı da buna bağlı | B |
| **Admin dinamik arama, 7 kopya** (düzeltildi) | `AdminTaskService:98`, `AdminModerationService:82,246`, `AdminSanctionService:142`, `AdminSupportService:77`, `AdminOrderService:44`, `AdminListingService:65`, `AdminUserService:54` | `AdminPageQuery` | O |
| **After-commit bloğu** (düzeltildi) | `AdminTaskService:549`, `AdminModerationService:486`, `AdminListingService:179`, `UserSanctionService:331` | `AfterCommit.run` ve `runOrLog`. Teklif, checkout ve stok tarafındaki üç kopya da buna geçti | K |
| **Elle yazılan JSON hata cevabı, 4 kez** (düzeltildi) | `AuthenticationFilter:211`, `SecurityConfig:163-190` ve `:195-218`, `RateLimitingFilter:170`. Biçimleri farklı, `errorCode` bazılarında yok. | `ErrorResponseWriter`. Hepsinde `errorCode` var; `error` artık her yerde HTTP durumunun adı | K |
| **SHA-256 yardımcısı, ~7 kez** (düzeltildi) | `Order`, `PasswordService` (iki kez), `TokenService`, `AdminAuthService`, `FavoriteStatsService`, `ListingViewService` | `Hashing.sha256Hex` | K |
| **İlan güncelleme akışı** (düzeltildi) | Vehicle, RealEstate ve Books `standardUpdate` adımlarını kopyalıyor | Tek şablon metot (2.2 ile birlikte) | O |
| **Kategori `instanceof` zincirleri** (bilerek bırakıldı) | `AuraListingSearchOrchestrator`, `ListingFocusAgentContextAdapter`, `GenericListingFilterService` | Her zincir tek yerde ve farklı bir çıktı üretiyor: kısa özellik metni, uzun metin, fiyat filtresi. Kategori başına sınıf açmak 6 yeni sınıf getirir, tekrar azaltmaz | - |
| **Token üretme ve kaydetme** (düzeltildi) | `LoginService:42-70` ve `OAuth2LoginSuccessHandler:74-81` | `SessionIssuer`. Google ile kayıt da bunu kullanıyor | K |
| **Hata iletme** (düzeltildi) | 128 yerde elle `Result.error(x.getMessage(), x.getErrorCode())`, 44 yerde `propagateError()` | 113 yer `propagateError()` oldu. Kalanlar exception'dan `Result` üretiyor, onlar tekrar değil | K |
| **Denetim kaydı** (düzeltildi) | `AuditLogService` dört benzer metot, `AuditEnumController` aynı listeyi iki kez kuruyor | Tek `record(...)` | K |
| **İptal ve iade akışı** (düzeltildi) | `OrderCancellationService`, `OrderRefundService`, `EscrowService` | Kullanıcı ve sistem iptali tek yolda, escrow iptal ve iadesi tek yolda. Aynı kalem iki kez gönderilirse artık bir kez sayılıyor | O |
| **Sepet fiyat bağlamı** (düzeltildi) | `CouponService:212`, `CheckoutPricingContextFactory:52`, `PaymentVerificationMessageBuilder` | `CheckoutPricingContextFactory` tek kaynak | K |

---

## 4. God servisler

| Sınıf | Satır / bağımlılık | Karışan işler | Bölme önerisi |
|---|---|---|---|
| `core/.../EnumReadService` (düzeltildi) | 719 / 26 | 24 repository ile tüm kategorilerin kataloğu | Silindi. Altı kategorinin her biri kendi `CatalogSection`'ını sunuyor (`listing/application/catalog`), en büyüğü 173 satır. `CatalogBundleService` birleştirip cache'liyor |
| `ai/.../MemoryService` (düzeltildi) | 723 | Saklama, metinden çıkarma, profil birleştirme, LLM çağrısı | `MemoryService` (189 satır), `MemoryExtractor`, `MemoryHeuristics`, `MemoryProfileMerger`, `MemoryText` |
| `admin/.../AdminTaskService` (düzeltildi) | 701 | Sorgu, 4 benzer görev oluşturma, atama, yaşam döngüsü | `AdminTaskQueryService`, `AdminTaskCreationService` (dört metot tek yoldan geçiyor), `AdminTaskService` (yaşam döngüsü, 305 satır), `AdminTaskDtoAssembler` |
| `admin/.../AdminModerationService` (düzeltildi) | 502 / 11 | Şikayet listesi, karar, itiraz | `AdminComplaintService` (257 satır), `AdminAppealService` (133), sonraki cezayı açıklayan `AdminSanctionLadderAssembler` |
| `chat/.../ChatService` (düzeltildi) | 498 / 11+ | Oda, mesaj, teklif, okunma durumu | `ChatRoomService`, `ChatMessageService`, `ChatRoomViewAssembler`. "Bu kişiye yazılabilir mi" kuralı dört yerdeydi, artık yalnızca `ChatMessagingPolicy`'de. Sohbet içi teklif 59 endpoint'le birlikte silinmişti |
| `user/api/UserController` (düzeltildi) | 268 / 12 servis | Yorum, teklif, şikayet, ilan, denetim uçları | 128 satır, 6 servis. Bu uçlar kendi modüllerine geçti, adresleri değişmedi: `UserReviewController`, `UserOfferController`, `UserComplaintController`, `UserListingController`, `UserAuditLogController`. Engelleme ve ayarlar için de `user` içinde birer controller var |
| `dashboard/.../DashboardService` (düzeltildi) | 436 | Alıcı ve satıcı paneli, sorgu dağıtma, hesap | `SellerDashboardService`, `BuyerDashboardService`. Ana sayfa ilan sayıları `ListingStatisticsService`'e geçti, böylece `listing` artık `dashboard`'a bağlı değil |
| `favorite/.../FavoriteService` (düzeltildi) | 345 / 12 | Favori ve toplu teklif gönderme (`:285-345`) | Toplu teklifin endpoint'i kullanılmıyordu, 59 endpoint'le birlikte silindi |
| `order/entity/Order` (düzeltildi) | 351 | Entity içinde hash ve iş kuralı | Buluşma kodu kuralları `MeetupCodes`'a, yorum yapılabilir mi kuralı `OrderReviewPolicy`'ye geçti. Kod doğrulama ve QR, `OrderCompletionService`'ten `OrderMeetupService`'e ayrıldı. Durum geçişleri bilerek entity'de kaldı: yalnızca kendi alanlarını değiştiriyorlar |

`showcase/ShowcaseService` (13 bağımlılık) ve `checkout/CheckoutOrchestrator` (12) sınırda. Orchestrator'ın işi zaten birleştirmek, onu bölmeyi önermiyorum.

**İlk üç satır için kontrol (2026-12-27):** Eski ve yeni kod aynı boş veritabanında çalıştırıldı. `/enums/all` ve 52 adımlık admin görevi, yaptırım, adres ve AI belleği akışı aynı cevapları verdi. Gemini çağrısı ve şikayet görevi bu akışta yoktu, onları birim testleri kapsıyor.

**Kalan altı satır için kontrol (2026-12-27):** Eski ve yeni kod aynı test verisiyle çalıştırıldı. 158 adımlık akış (şikayet ve itiraz kararı, sohbet, engelleme, iki panel, `/users` uçları, buluşma kodu, yorum) ve önceki 52 adımlık akış aynı cevapları verdi. WebSocket ile mesaj gönderme bu akışta yoktu; aynı `ChatMessageService` metotlarını çağırıyor.

---

## 5. Mimari kurallar

**5.1 `Result` ile transaction kuralı (düzeltildi, 2026-12-27).** 2.2, 2.5 ve 2.7'nin ortak kökü bu. `setRollbackOnly` yalnızca dört serviste var. Öneri: yazma yapan servislerde iş hatası `BusinessException` ile atılsın, `Result` yalnızca okuma ve doğrulama için kalsın. Alternatif, `Result.isError()` dönen `@Transactional` metotları geri alan tek bir aspect. İkincisi daha az kod değiştirir, birincisi daha açık. Birincisini öneririm.

- **Yapılan:** İkinci yol seçildi: `core/result/ResultRollbackAspect`. Transaction'ı açan metot hata `Result`'ı dönerse yazılanlar geri alınır.
- **Neden ikinci yol:** Yazma yapan 86 metot `Result` dönüyor ve para akışlarındaki çağıranlar `isError()` ile stok bırakıyor. Hepsini exception'a çevirmek bu akışları baştan yazmak demekti. Tek kural, sonradan eklenecek metotları da kapsıyor.
- **Bulunan yeni hatalar [Ç]:** Geçersiz kampanya güncellemesi hata dönüyor, ama kaydediliyordu (yüzde 500 indirim veritabanına yazıldı). Geçersiz kupon güncellemesi de aynıydı. İkisi de artık yazılmıyor.
- **Bilerek kaydedilenler:** Hatalı buluşma kodu sayacı, hatalı şifre sıfırlama kodu sayacı ve süresi dolan teklif. Bunlar `Result.errorKeepingChanges` ile işaretli.
- **Kalkan kod:** Checkout, iade ve ilan güncellemesindeki elle geri alma satırları. Sipariş zamanlayıcısı ile yasaklı satıcı işi, hata alınca artık kendi transaction'ını geri alıyor.

**5.2 `core` ters yönde bağımlı (büyük kısmı düzeltildi, 2026-12-27).** `core`, `listing`'den 58, `user`'dan 23, `email`'den 12 import alıyordu.

- **Yapılan:** Her modül kendi enum'larını bir `EnumSection` ile veriyor, `EnumCatalogService` yalnızca birleştiriyor. Ücret tablosu ve komisyon duyurusu `pricing`'e taşındı. `OutboxStatus` zaten `core`'daydı.
- **Sonuç:** `listing` 0, `user` 19, `email` 4. Kalanlar güvenlik filtresi, doğrulama kodu, denetim kaydı ve outbox.

**5.3 Karşılıklı bağımlılık.** Yaklaşık 30 çift: order-payment, order-escrow, payment-user, listing-pricing, coupon-pricing gibi. Modüller birbirinin repository'sini kullanıyor. `dashboard`'daki port ve adapter yaklaşımı iyi bir örnek, ama portlar `Object[]` ve entity döndürüyor; küçük record'lara çevrilmeli.

**5.4 `User` entity'sinde 9 koleksiyon (düzeltildi, 2026-12-27).** Sekizi hiç okunmuyordu (`listings`, `emails`, `tokens`, `fromPayments` gibi) ve kaldırıldı. Yalnızca `addresses` kaldı, kargo kullanıyor. Kullanıcı satırı hiçbir yerde silinmediği için cascade ayarlarını kullanan kod yoktu. Tablolar değişmedi.

**5.5 Sahte principal.** `AuthenticationFilter:167`, adı boş ve `accountVerified=true` bir `User` nesnesi kuruyor. Bu alanları okuyan kod yanlış değer alır. `AuthenticatedUser(id, email, roles, plan)` record'u daha güvenli.

**5.6 İki hata biçimi.** `GlobalExceptionHandler` çoğunlukla `ProblemDetail`, `ResultFailureException` için `{error, message}` dönüyor. Ayrıca `ChatRoomService`, `ChatMessageService`, `EWalletValidator`, `OrderMeetupService`, `UserSanctionService` ve `CloudinaryService` koda sahip olmayan `IllegalArgumentException` ya da `SecurityException` atıyor.

**5.7 Kendini `@Lazy` ile çağırma.** 7 sınıfta var; `ListingSearchService`'te de 6 kategori servisi `@Lazy` alınıyor. Bazı `@Transactional` ve `@CacheEvict` işaretleri aynı sınıf içinden çağrıldığı için çalışmıyor: `AbstractListingService.standardUpdate`, `ReviewService.getListingReviewStats`.

**5.8 Şema değişikliği uygulama içinde.** `AgreementSchemaStartupRunner:31` her açılışta `ALTER TABLE` çalıştırıyor. Kolon V1'den beri `TEXT`. Sınıf silinmeli.

**5.9 Tek uygulamalı arayüzler.** `IPricingService`, `IOfferService`, `IUserService` gibi yaklaşık 14 arayüzün tek uygulaması var. Zarar vermiyor, ama yeni eklenmesin.

---

## 6. Performans

**Düzeltildi (2026-12-27).** Eski ve yeni kod aynı veriyle çalıştırıldı, 27 cevap karşılaştırıldı. Tek fark, siparişteki izinli işlemlerin her çalıştırmada değişen sırasıydı.

| Ekran | Önce (sorgu) | Sonra (sorgu) |
|---|---|---|
| 20 ilanlık filtre listesi | 34 | 15 |
| İlanlarım | 35 | 16 |
| Arama | 35 | 16 |
| Favoriler / sepet | 36 / 28 | 17 / 17 |
| Alıcı / satıcı siparişleri | 51 / 54 | 18 / 17 |
| Satıcı / alıcı paneli | 19 / 44 (5 bağlantı) | 13 / 17 (1 bağlantı) |
| Aktif kuponlar | 13 | 3 |
| Aura fiyat kıyası | 54 | 30 |

60 eşzamanlı panel isteğinde en yavaşı 1.005 ms'den 514 ms'ye, en yüksek açık bağlantı 20'den 15'e indi. 50 bin başlıkta forum araması 219 ms'den 0,4 ms'ye indi.

Öneriden ayrılan kararlar:

- Favori istatistikleri cache'i kaldırıldı. Toplu kayıt ilana göre silinemiyor; 200 bin favoride iki sorgu birlikte yaklaşık 2 ms sürüyor.
- Yorum istatistikleri cache'i (`user:stats:reviews`) aynı kaldı. Yorum seyrek yazılıyor.
- Aura kıyası hâlâ ortalamaya bakıyor. Medyana geçmek cevabı değiştirirdi.
- Rozetler dört küçük sorgu olarak kaldı, artık tek bağlantı kullanıyor.
- `idx_users_phone` **silinmedi**. Rapor yanılmış: `users.phone` için veritabanında benzersiz kısıt yok, entity'de `unique = true` yazıyor.

Bu sırada bulunanlar:

- Entity'lerde yazan 12 indeks (mesaj odası, teklif süresi, ödeme idempotency dahil) hiçbir migration'da yoktu, yalnızca Flyway ile kurulan veritabanında eksikti. V74 ekliyor.
- `reviews.order_item_id` Flyway ile kurulan veritabanında benzersiz, dev veritabanında değil. Dokunulmadı.
- `/favorites/top-listings` eşit favori sayısında sırayı rastgele veriyor. Dokunulmadı.

İlk bulgular:

| Konu | Bulgu | Öneri | Kanıt |
|---|---|---|---|
| **İlan listesinde N+1** | Her ilan için ayrı stok sorgusu. 5 ilan 17, 20 ilan 32, 40 ilan 52 sorgu. Kaynak: `ListingMapper` içindeki `InventoryService`. | Stokları tek sorguda çek, mapper'a map ver | [Ç] |
| **Panel sorguları** | Satıcı paneli 14, alıcı paneli 12 paralel sorgu. 25 eşzamanlı istekte 20 bağlantılık havuz doldu, 60 istekte 51 thread bağlantı bekledi. İstekler hata almadı, en yavaşı 1,6 sn sürdü (neredeyse boş veritabanında). | Sayımları 3-4 toplu sorguda birleştir, paralelliği kaldır | [Ç] |
| **Cache temizliği** | Her favori işlemi ve yorum tüm kullanıcıların istatistik cache'ini, her ödeme olayı (vitrin ve ilan ücreti dahil) tüm `user:profile` ve `listing:userListings` cache'ini siliyor (`InventoryKafkaConsumer:35`). | Anahtara göre temizle | [O] |
| **Kupon listesi** | `CouponMapper` kupon başına ek sayım sorgusu atıyor. | Toplu sayım | [O] |
| **Kupon önizleme** | `CouponService.previewPricing:177` okuma işi için yazma transaction'ı ve teklif kilidi kullanıyor. | `readOnly` ve kilitsiz sorgu | [O] |
| **Admin sayaçları** | Kullanıcı detayında 10, yaptırım istatistiğinde 7 ayrı `COUNT`. | `COUNT ... FILTER` ile tek sorgu | [O] |
| **Rozet sayaçları** | `UserBadgeService` her yoklamada 4 küçük sorguyu 4 bağlantıda açıyor. | Tek sorgu | [O] |
| **Aura fiyat kıyası** | Yalnızca fiyat için 80'e kadar tam ilan DTO'su yükleniyor. | Medyan ve yüzdelik sorgusu | [O] |
| **Bildirimi okundu yapma** | Tüm okunmamışları belleğe alıp tek tek güncelliyor. | Toplu `UPDATE` | [O] |
| **Forum araması** | Üç kolonda baştan jokerli `LIKE`, indeks yok. | `pg_trgm` indeksi | [O] |

**İndeksler (dev veritabanından).** 102 tabloda 319 indeks var.

- *Eksik ve işe yarar:* `order_item_cancels.order_item_id`, `order_item_refunds.order_item_id`, `complaints.listing_id`, `campaign_eligible_types.campaign_id`, `coupon_eligible_types.coupon_id`, `coupon_eligible_users.coupon_id`, `offers.parent_offer_id`.
- *Gereksiz, daha geniş bir indeks zaten kapsıyor:* `idx_verification_codes_user_id`, `idx_orders_status`, `idx_cart_user`, `idx_messages_recipient_id`, `idx_favorite_lists_user_id`, `idx_showcases_listing_id`, `idx_user_agreements_user_id`, `idx_event_read_lookup`, `idx_listing_attribute_options_definition`, `idx_electronic_model_variants_model`, `idx_user_blocks_blocker`, `idx_admins_status`. `idx_users_phone` de benzersiz kısıtla aynı.

Dev veritabanı küçük. Forum dışındaki indekslerin gerçek kazancı ölçülmedi.

---

## 7. Ölü ve gereksiz kod

**Silindi (2026-12-27).** Her madde silinmeden önce kaynakta, testlerde ve dokümanlarda yeniden arandı.

- `ShowcaseRedisManagerService` ve yazdığı Redis anahtarı. Eski anahtarlar kendi süreleri dolunca kaybolur.
- `EnumReadService`'teki 24 tekil getter (raporda 23 yazıyordu). Testleri `getCatalogEnumBundle` üzerinden çalışıyor.
- `NotificationTemplateCatalog`'daki 15 kısa overload.
- `AgreementService.updateAgreement*` (4 metot) ve onlarla birlikte boşa düşen `AgreementVersionHelper` ile `INVALID_VERSION`.
- `EWalletService.debitFromUser` ve yalnızca onun kullandığı `buildRefundDebitPayment`; `EscrowService.sumSellerAmountsByOrderIds`; `InventoryRedisReservationService.reserveStock` ve `reserve_stock.lua`.
- 6 repository metodu ile `BookWorkRepository`, `BookPublisherRepository`, `BookAuthorRepository`. `OfferStatisticsPort`'taki iki metot performans grubunda silinmişti.
- `OfferService`'teki 7 `catch (ObjectOptimisticLockingFailureException)` ve `OfferStockHoldService.releaseNow(Offer)`. Çakışma commit anında çıkar, `GlobalExceptionHandler` 409 `CONCURRENT_MODIFICATION` döner, rollback stok tutmasını bırakır. Dokümanlar bunu yanlış anlatıyordu, düzeltildi.
- `GeminiController` (`/ai/tests/*`), `RateLimitTestController` ve `app.test-endpoints.enabled` ayarının kontrolü.

Yeni kod sıfır bir veritabanıyla açıldı, katalog ve sözleşmeler doldu. 1139 unit test geçti.

**Frontend'in çağırmadığı 59 endpoint silindi (2026-12-27).** Depoda mobil uygulama yok. Dış bir istemci taramayla görülemez; varsa bu uçlar artık yanıt vermez.

| Alan | Uçlar |
|---|---|
| Kategori `/filter` | `books`, `clothing`, `electronics`, `real-estates`, `sports`, `vehicles` |
| Katalog | `catalog/vehicle` altında `brands`, `models`, `generations`, `versions`, `trims`, `types`; `catalog/real-estate/specs` altında `room-configs`, `zoning-statuses`; `vehicles/brand/../model/..`, `clothing/brands/../types/..`, `electronics/electronic-types/..` |
| Favori ve takip | `favorites` altında `count/..`, `ids`, `stats` (GET ve POST), `top`, `top-listings`, `listings/../broadcast-offer`; `favorite-lists/popular`; `follows` altında `check/..`, `followers`, `following` |
| İlan | `listings` altında `fee-config`, `my/status/..`, `my/view-stats`, `../reviews`, `../review-stats`, `../active-viewers`, `../view-stats`; `price-history/listing/..` altında `exists`, `latest` |
| Sepet ve sipariş | `cart/count`, `cart/reservations/count/..`, `DELETE checkout/reservation/..`, `orders/pending-completion`, `orders/items/../review`, `showcases/pricing-config` |
| Denetim kaydı | `audit/enums` altında 3 uç; `admin/audit-logs` altında `date-range`, `user/id/..`, `failed-attempts/ip/..`, `failed-attempts/user/..` |
| Diğer | `agreements` altında `initialize`, `user/status/..`, `user/acceptance-history/..`; `chats/messages/unread-count`, `chats/messages/user`, `chats/rooms/../offers`; `emails/my-emails/..`, `PUT users/email`, `DELETE ai/memories/interests` |

- Uçlarla birlikte boşa düşen kod da silindi: yaklaşık 40 servis metodu, yaklaşık 30 repository sorgusu, `AuditEnumController`, 5 DTO, 3 hata kodu (`EMAIL_UNCHANGED`, `EMAIL_ALREADY_IN_USE`, `TOO_MANY_LISTING_IDS`), `catalog:vehicle` ve `listing:views:listing` cache tanımları, 4 `favorites` ayarı.
- Bu özelliklerin artık API'si yok: kullanıcının kendi e-postasını değiştirmesi, sohbet içinden teklif açmak, favorileyenlere toplu özel teklif göndermek, Aura hafızasından tek ilgi alanı silmek. Hiçbirinin ekranı yoktu.
- Sözleşmeler `agreements` seed'i ile kurulur (`/agreements/initialize` yerine).
- Kategori filtreleri `POST /api/v1/listings/filter` üzerinden çalışmaya devam ediyor.

Sonuç: 1136 unit test geçti (silinen metotların 3 testi kalktı). Uygulama sıfır bir veritabanıyla açıldı, kataloglar doldu; uygulamanın yayınladığı 290 uç arasında silinen 59 uçtan hiçbiri yok.

**Karar bekliyor**

- **Sipariş outbox'ı:** `order.cancelled.v1` ve `order.refunded.v1` mesajlarını kimse okumuyor. Kaldırmak `order_outbox_events` tablosunu, worker'ı, admin ekranındaki outbox türünü ve iki entegrasyon testini de siler.
**Yeni bulundu, silinmedi**

- 23 hata kodunu hiçbir sınıf kullanmıyor (6'sı `PaymentErrorCodes`, 3'ü `AuthErrorCodes`).
- `Listing.canBePublished` yalnızca kendi testinde kullanılıyor.

---

## 8. Küçük temizlik

- 81 log satırında e-posta ya da kullanıcı adı var; en çok `EWalletService` (15) ve `AuthController` (9). Kullanıcı numarası yeterli.
- 377 yerde import yerine tam sınıf yolu yazılmış.
- 98 yerde `Object[]` kullanılıyor; projection ya da record ile değiştir.
- "Vehicle ve RealEstate hariç" kuralı 6 yerde elle yazılmış, oysa `DiscountEligibility` ve `ListingType.chargesCreationFee()` var.
- `AccessRevocationService.isAdminRevoked:65` Redis hatasında admin'i içeri alıyor, kullanıcı tarafı ise reddediyor. Tersi beklenir.
- `CookieUtils:161` `SameSite` için başlık metnini elle düzenliyor; `ResponseCookie` yeterli.
- `ListingMapper`'da aynı 15 `@Mapping` satırı 6 kez tekrar ediyor; `@InheritConfiguration` kullan.

---

## 9. Önerilen sıra

1. **Güvenlik ve veri doğruluğu (tamamlandı, 2026-12-27):** 2.1, 2.2, 2.3, 2.4, 2.5, 2.10. Her düzeltme önce hatayı gösteren testle gelsin.
2. **Görünen hatalar (tamamlandı, 2026-12-27):** 2.6, 2.7, 2.8, 2.9 ve bölüm 2'nin son tablosu.
3. **Ortak kural (tamamlandı, 2026-12-27):** 5.1.
4. **Performans (tamamlandı, 2026-12-27):** ilan listesi N+1, panel sorguları, eksik indeksler, bölüm 6'nın kalanı.
5. **Ölü kod (tamamlandı, 2026-12-27):** bölüm 7. 59 kullanılmayan endpoint de silindi. Sipariş outbox'ı karar bekliyor.
6. **Tekrarlar (tamamlandı, 2026-12-27):** bölüm 3. `instanceof` zincirleri bilerek bırakıldı.
7. **God servisler ve modül sınırları (tamamlandı, 2026-12-27):** `EnumReadService`, `User` koleksiyonları, `MemoryService`, `AdminTaskService` ve bölüm 4'ün diğer satırları. 5.3 ve 5.5-5.9 duruyor.

---

## 10. Dokunma, iyi durumda

- Stok: Redis Lua rezervasyonu, hold defteri ve mutabakat işi.
- `complaint` ve `support` modüllerinin yapısı.
- `PublicEndpointRegistry` ve `PublicRouteRequestMatcher`, `RateLimitingFilter`, `ClientIpResolver`.
- Müşteri tarafındaki token rotasyonu, hash'li token saklama ve giriş denemesi sınırı (2.1 dışında).
- AI bütçe sınırı ve AI çağrılarının çoğunlukla transaction dışında tutulması.
- `SanctionEscalationPolicy` gibi saf policy sınıfları.

---

## 11. Yöntem ve sınırlar

- Büyük servislerin ve para, stok, kimlik, admin, AI kodunun tamamı okundu. İlan seed ve örnek veri üreticileri (yaklaşık 2.700 satır), spec validator'lar ve küçük DTO'lar yalnızca tarandı.
- Ölü kod ve endpoint listesi metin taramasıyla çıkarıldı. Yansıma ya da dış istemci kullanımı görünmez.
- [O] işaretli maddeler çalıştırılmadı.
- Geçici kopyada 1024 mevcut unit test geçti. Kendi doğrulama testlerim projeye eklenmedi.
