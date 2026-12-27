# Yük ve eşzamanlılık testi (26 Kasım 2026)

Tek bilgisayarda çalışan backend'in aynı anda gelen isteklerde doğru ve ne kadar hızlı çalıştığını ölçtük. Bu bir ölçüm kaydıdır; sonraki kod değişikliklerinden sonra tekrarlanmadı.

**Ortam:** tek Spring Boot sunucusu (Java 21), PostgreSQL 15 (20 bağlantı), Redis 7, Kafka 3.7. Araçlar: `curl`, Python, `k6`.

**Sonuç:** Hiçbir testte fazla satış, çift ödeme ya da eksi bakiye oluşmadı. Bir hata bulundu ve düzeltildi. Üç yavaş okuma düzeltilince 300 kullanıcıda saniyedeki istek 56'dan 125'e çıktı.

## 1. Aynı anda gelen istekler

| Deneme | Beklenen | Sonuç |
| :--- | :--- | :--- |
| Aynı `Idempotency-Key` ile 15 para yatırma (1.000 TL) | Bakiye bir kez artar | 15 istek de 200, bakiye +1.000 TL |
| 5 adet ürüne aynı anda 12 alıcı | 5 satış | 5 sipariş, 7 `INVENTORY_INSUFFICIENT_STOCK`, stok 0, ilan `SOLD` |
| 1.500 TL bakiyeyle 8 kez 1.100 TL'lik checkout | En çok 1 satış | 1 sipariş, bakiye 400 TL |
| Aynı refresh token ile 6 yenileme | Yalnız biri geçer, oturum kapanır | 1 × 200, 5 × 401, bütün oturum iptal |
| 25 alıcı aynı anda checkout | Hepsi başarılı | 25/25 (2,4 sn), PostgreSQL ve Redis stoğu eşit |

## 2. Güvenlik ve sınırlar

| Deneme | Sonuç |
| :--- | :--- |
| CSRF token'ı olmadan yazma isteği | 403 |
| Kullanılmış refresh token'ı yeniden gönderme | 401, oturum ailesi iptal |
| Genel sınır (dakikada 150), 160 istek | 150 geçti, 10 × 429 |
| Ödeme sınırı (dakikada 10), 13 istek | 10 geçti, 3 × 429 |
| Saldırgan IP'den 6 yanlış şifre, aynı anda gerçek kullanıcı | Saldırgan kilitlendi, kullanıcı girdi |

## 3. Bulunan hata

Ödeme kodu göndermeden checkout yapılınca sistem kod üretip gönderiyor, sonra checkout'u geri alırken kodun veritabanı kaydını da siliyordu. Kullanıcıya giden kod geçersiz kalıyordu.

Düzeltme: kod artık ayrı bir transaction'da kaydediliyor (`VerificationService.generateVerification`, `REQUIRES_NEW`). Test: `PaymentVerificationServiceTest.generateVerificationUsesRequiresNewSoCodeSurvivesCheckoutRollback`.

## 4. Hızlandırılan okumalar

1. **"Şu an bakanlar" sayısı:** 12 ilanlık sayfa için Redis'e 24 ayrı istek gidiyordu, şimdi tek istek gidiyor (`ListingViewService.getActiveViewerCounts`).
2. **Favori sayısı:** aynı sayı iki kez sorgulanıyordu, ikincisi kaldırıldı.
3. **Çok satanlar ve vitrin:** giriş yapmamış ziyaretçiler için 60 saniyelik cache eklendi.

## 5. Yük testi

30-35 saniye, yalnızca okuma istekleri: arama %25, ilan detayı %20, vitrin %20, çok satanlar %15, şehir listesi %10, sözleşmeler %10. Hiçbir çalışmada hata oluşmadı.

| Eşzamanlı kullanıcı | İstek/sn | Ortanca süre | En yavaş %5 | En yavaş |
| :--- | ---: | ---: | ---: | ---: |
| 150, önce | 64 | 1,28 sn | 2,04 sn | 3,35 sn |
| 300, önce | 56 | 3,95 sn | 6,02 sn | 7,77 sn |
| 300, sonra | 125 | 1,66 sn | 3,14 sn | 5,44 sn |
| 1.000, sonra | 144 | 3,95 sn | 7,72 sn | 9,86 sn |

1.000 kullanıcıda cevap süresi veritabanı bağlantısı bekleme sınırına (10 sn) yaklaştı. Tek sunucunun pratik sınırı budur. Daha fazlası için önce `/api/v1/listings/search` cevabını kısa süreli cache'lemek, sonra ikinci bir sunucu eklemek mantıklıdır.
