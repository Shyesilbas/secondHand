# İstek sınırları ve deneme kilitleri

Bir kullanıcının ya da IP'nin bir işlemi ne sıklıkta yapabileceğini ve sınır aşılınca ne olduğunu anlatır.

## 1. Bütün sınırlar

| Ne | Sınır | Aşılınca |
| :--- | :--- | :--- |
| Giriş, kayıt vb. (`/api/v1/auth/**`) | IP başına dakikada 20 | 429 `RATE_LIMIT_EXCEEDED` |
| Ödeme ve para hareketi | IP başına dakikada 10 | 429 `RATE_LIMIT_EXCEEDED` |
| Aura (`/api/v1/ai/**`) | IP başına dakikada 15 | 429 `RATE_LIMIT_EXCEEDED` |
| Diğer bütün istekler | IP başına dakikada 150 | 429 `RATE_LIMIT_EXCEEDED` |
| Yanlış şifre, aynı hesap ve aynı IP | 15 dakikada 5 | Giriş 15 dk kapanır (429 `ACCOUNT_LOCKED`) |
| Yanlış şifre, aynı IP (hangi hesap olursa olsun) | 15 dakikada 20 | Giriş 15 dk kapanır |
| Yanlış ödeme kodu | 15 dakikada 3 | 429 `PAYMENT_VERIFICATION_LOCKED` |
| Güvenli buluşma kodu | 3 yanlış deneme | Sipariş 15 dk kilitlenir ([ayrıntı](safe-meetup-delivery-and-verification.md)) |
| Güvenli buluşma kodunu yenileme | 30 saniyede bir | `RATE_LIMIT_EXCEEDED` |
| Şikayet | Kullanıcı başına 24 saatte 5 | `COMPLAINT_DAILY_LIMIT_REACHED` |
| Aura sorusu | Günde 2, Premium'da 8 | 403 `AURA_LIMIT_EXCEEDED` |
| Aura'nın canlı ilan araması | Kullanıcı başına dakikada 12 | Arama atlanır, sohbet sürer |
| Aura özeti isteyen ziyaretçi | IP başına saatte 10 | Yeni özet üretilmez |
| Bütün platformun Gemini isteği | Günde 250 (`gemini.api.daily-global-limit`) | 429 `AI_DAILY_BUDGET_EXCEEDED` |

## 2. Genel istek sınırı

[`RateLimitingFilter`](../src/main/java/com/serhat/secondhand/core/security/RateLimitingFilter.java) her isteği kimlik kontrolünden önce sayar; fazla istek veritabanına hiç ulaşmaz. Sayaçlar Redis'tedir (`ratelimit:{kategori}:{ip}:{pencere}`), bu yüzden sunucu sayısı sınırı değiştirmez.

- **"Para hareketi" neleri kapsar?** `/api/v1/payments/**` altındaki bütün istekler; ayrıca checkout, stok ayırma, cüzdana yatırma ve çekme, üyelik, vitrin ve ilan ücreti için `GET` dışındaki istekler (`MONEY_WRITE_PREFIXES`).
- **Sayılmayanlar:** `OPTIONS`, Swagger, `/ws/**`, `/actuator/**`.
- **Cevap:** her cevapta `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` vardır. 429'da ayrıca `Retry-After` header'ı ve gövdede `retryAfter` bulunur.
- **Redis kapalıysa istek reddedilir:** 503 `RATE_LIMITER_UNAVAILABLE`. Sınırı kaldırmak yerine durmayı seçtik; Redis'i düşüren biri sınırsız istek atamasın.

| Ayar | Varsayılan |
| :--- | :--- |
| `RATE_LIMIT_ENABLED` | `true` (prod'da `false` ise uygulama açılmaz) |
| `RATE_LIMIT_AUTH` / `RATE_LIMIT_PAYMENT` / `RATE_LIMIT_AI` / `RATE_LIMIT_GENERAL` | 20 / 10 / 15 / 150 |
| `RATE_LIMIT_WINDOW` | 60 (saniye) |
| `RATE_LIMIT_TRUST_FORWARDED_HEADERS` | `true` |
| `RATE_LIMIT_TRUSTED_PROXIES` | `127.0.0.0/8`, `::1/128`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `fc00::/7` |

## 3. Gerçek IP nasıl bulunur?

`X-Forwarded-For` header'ını client da yazabilir, bu yüzden ona körü körüne güvenilmez ([`ClientIpResolver`](../src/main/java/com/serhat/secondhand/core/security/ClientIpResolver.java)):

1. İstek güvenilen bir proxy'den gelmiyorsa header yok sayılır, bağlantının kendi IP'si kullanılır.
2. Güvenilen proxy'den geliyorsa liste sağdan sola okunur. Güvenilen proxy olmayan ilk adres gerçek kullanıcıdır; solundakiler sahte olabilir.

```
X-Forwarded-For: sahte-ip, 203.0.113.9     bağlantı: 10.0.0.5 (proxy)
Sonuç: 203.0.113.9
```

IP yerine alan adı yazılmışsa DNS sorgusu yapılmaz, bağlantının IP'si kullanılır.

## 4. Yanlış şifre kilidi

[`LoginAttemptService`](../src/main/java/com/serhat/secondhand/auth/application/LoginAttemptService.java) iki sayaç tutar:

- **Hesap + IP:** Biri sizin e-postanızla yanlış şifre denerse kendi IP'si kilitlenir; siz kendi IP'nizden girebilirsiniz.
- **Yalnız IP:** Tek IP'den çok sayıda hesabın denenmesini durdurur. Doğru bir giriş bu sayacı sıfırlamaz; yoksa saldırgan kendi hesabıyla girip sayacı temizlerdi.

## 5. Aura sınırları

- Günlük soru hakkı `users` tablosunda tek `UPDATE` ile düşülür; aynı anda gelen iki istek sınırı geçemez. Soru cevaplanamazsa hak geri verilir. Sayaç her gün sıfırlanır.
- Gemini'nin kendisi 429 dönerse beklenmez, `AI_RATE_LIMIT_EXCEEDED` gösterilir.
- Redis kapalıysa Gemini'ye istek gitmez.
- Özet üretimi hata verirse aynı özet 120 saniye yeniden denenmez (`ai.summary.negative-cache-seconds`).
