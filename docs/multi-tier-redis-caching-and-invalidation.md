# Cache

Hangi verinin Redis'te ne kadar tutulduğunu, ne zaman silindiğini ve yeni bir cache'in nasıl ekleneceğini anlatır. Bütün cache'ler [`CacheConfig`](../src/main/java/com/serhat/secondhand/core/config/CacheConfig.java) içinde tanımlıdır.

## 1. Neyi, ne kadar tutuyoruz?

| Süre | Cache | İçerik |
| :--- | :--- | :--- |
| 3 gün | `ai:summaries` | Aura yorum özetleri |
| 24 saat | `catalog:enums`, `catalog:attributeDefinitions` | Katalog listeleri |
| 2 saat | `order:completed` | Bitmiş siparişler |
| 2 saat | `payment:stats` | Kullanıcının ödeme istatistikleri |
| 2 saat | `payment:exchangeRates` | Döviz kurları |
| 15 dk | `user:profile` | Kullanıcı profili |
| 10 dk | `user:stats:reviews`, `listing:views:seller`, `listing:userListings`, `listing:userListings:version`, `listing:bestSellers` | Listeler ve istatistikler |
| 5 dk | `listing:globalStats`, `listingStats`, `dashboard:seller`, `dashboard:buyer` | Sayımlar, paneller |
| 60 sn | `listing:bestSellers:public`, `showcase:active:public` | Giriş yapmamış ziyaretçilerin gördüğü listeler |

Süresi yazılmamış bir cache 30 dakika yaşar. `null` sonuç saklanmaz.

İl, ilçe ve mahalle listesi ayrıdır: [`LocationCatalogService`](../src/main/java/com/serhat/secondhand/listing/application/common/LocationCatalogService.java) bunları doğrudan `v6:catalog:locations:*` altında 7 gün tutar.

## 2. Ne zaman siliniyor?

| Olay | Silinen |
| :--- | :--- |
| Ödeme, cüzdan ya da escrow hareketi | İlgili kullanıcıların `payment:stats` kayıtları |
| Yeni yorum | `user:stats:reviews`. Aura özeti yalnızca henüz yorum yoktuysa ya da son özetten beri 5 yorum geldiyse (`ai.summary.refresh-after-new-reviews`); her yorum Gemini'ye istek açmasın |
| Kullanıcı bilgisi değişti | O kullanıcının `user:profile` kaydı |
| İlan ya da kampanya değişti, ürün satıldı, ilan kaldırıldı | O satıcının `listing:userListings:version` kaydı |
| Vitrin değişti | `showcase:active:public` |
| Sipariş adı değişti | O siparişin `order:completed` kaydı |
| Katalog seed'i çalıştı | Bütün `catalog:*` |

**Satıcının ilan sayfaları** birçok kayıttan oluşur. Hepsini aramak yerine sayfa key'ine bir sürüm değeri konur; sürüm silinince eski sayfalar artık okunmaz ve süresi dolunca kaybolur. Diğer satıcıların cache'i etkilenmez.

Diğer cache'ler yalnızca süresi dolunca yenilenir. Kampanyanın planlı başlangıç ve bitişi de satıcı listesine en geç 10 dakikada yansır.

Silme işlemi commit'ten sonra yapılır. Önce yapılsaydı, aynı anda gelen bir okuma eski değeri yeniden cache'leyebilirdi.

## 3. Redis çalışmazsa

Cache hataları loglanır ve veri veritabanından okunur; istek düşmez ([`CacheErrorHandlerConfig`](../src/main/java/com/serhat/secondhand/core/config/CacheErrorHandlerConfig.java)). Silme sırasında Redis kapalıysa eski değer süresi dolana kadar görünebilir.

## 4. Yeni cache ekleme

1. `CacheConfig` içinde adını ve süresini tanımlayın.
2. Metoda `@Cacheable` koyun. Metot başka bir sınıftan çağrılmalıdır; aynı sınıf içindeki çağrıda cache çalışmaz.
3. Veriyi değiştiren her yere `@CacheEvict` ekleyin. Kullanıcıya ait veride `allEntries` kullanmayın, yalnız o kullanıcının kaydını silin.
4. DTO döndürün; JPA entity döndürmeyin. `Page` yerine `CachedPage` kullanın.
5. Key'i `String` olmayan bir `Map` döndürmeyin: cache'ten `String` key'lerle döner ve `map.get(uuid)` hep `null` verir. `ListingReviewStatsMap` gibi adlandırılmış bir alt sınıf kullanın.
6. Cache adı, doğrudan yazılan bir Redis key'iyle aynı önekle başlamamalı; toplu silme o key'leri de siler. `RedisKeyNamespaceTest` bunu yakalar.
7. Hızlı değişen sayaçları (okunmamış mesaj gibi) cache'lemeyin.

Saklanan verinin biçimi uyumsuz değişirse `CACHE_VERSION` değerini artırın; eski kayıtlar okunmaz ve kendiliğinden silinir. Redis'i elle boşaltmayın: aynı Redis'te stok ayırmaları ve oturum iptalleri de vardır. `RedisKeys` içindeki key'ler bu sürümle değişmez.

Cache'e yazılan her değer sınıf adını (`@class`) taşır ve yalnız izin verilen paketlerin sınıfları geri okunur.
