# Giriş, oturum ve güvenlik

Kullanıcının nasıl giriş yaptığını, oturumun nasıl yenilendiğini ve bir isteğin hangi kontrollerden geçtiğini anlatır. Modül özeti: [auth/README.md](../src/main/java/com/serhat/secondhand/auth/README.md). Admin girişi ayrıdır: [admin belgesi](admin-panel-identity-and-task-management.md).

## 1. Bir isteğin geçtiği kontroller

1. `SecurityHeadersFilter`: güvenlik header'larını ekler.
2. `RateLimitingFilter`: çok sık istek atanı durdurur ([ayrıntı](rate-limiting-and-throttling-architecture.md)).
3. CORS ve CSRF: istek izinli bir siteden mi geliyor, yazma isteğinde CSRF token'ı var mı?
4. `AuthenticationFilter`: token'dan kullanıcıyı bulur.
5. Yetki: `@PublicEndpoint` olmayan her endpoint giriş ister.
6. `@PreAuthorize` ve sahiplik: kullanıcının rolü yeterli mi, kayıt onun mu?

Sıra [`SecurityConfig`](../src/main/java/com/serhat/secondhand/core/config/SecurityConfig.java) içindedir. Sunucuda HTTP oturumu tutulmaz.

## 2. Token'lar

| Token | Ömür | Cookie |
| :--- | :--- | :--- |
| Access | 15 dakika | `sh_at`, her isteğe gider |
| Refresh | 7 gün; "beni hatırla" ile 30 gün | `sh_rt`, yalnızca `/api/v1/auth` altına gider |

- İkisi de `HttpOnly` cookie'dir; JavaScript okuyamaz. API client'ları access token'ı `Authorization: Bearer` ile de gönderebilir.
- Refresh token veritabanında yalnızca SHA-256 hash'i ile durur.
- Kullanıcı bilgisi, rol ve plan her istekte veritabanından değil token'dan okunur. Bu yüzden rol ya da plan değişikliği en geç 15 dakikada yansır.
- Cookie ayarları `app.auth.cookie.*` altındadır; prod'da `secure=true` zorunludur.

Token çiftini yalnızca [`SessionIssuer`](../src/main/java/com/serhat/secondhand/auth/application/SessionIssuer.java) üretir.

## 3. Oturum yenileme ve çalınmış token

Her yenilemede eski refresh token iptal edilir, yenisi verilir. Aynı girişten doğan token'lar bir "aile"dir (`familyId`).

| Gelen refresh token | Sonuç |
| :--- | :--- |
| Geçerli | Yeni token çifti |
| İmzası bozuk ya da süresi dolmuş | 401 |
| Daha önce kullanılmış | Çalınmış sayılır: **bütün aile iptal edilir**, 401 |
| Hesap kapalı | Reddedilir |
| İki sekme aynı anda yeniledi | Biri yeni token alır, diğeri 401 alır; aile iptal edilmez |

Hesap, token'daki e-postadan değil veritabanındaki token kaydından bulunur; e-posta başka bir hesaba geçse de eski token o hesabı açamaz. Süresi dolan kayıtları `TokenCleanupScheduler` 5 dakikada bir temizler.

**Access token'ı hemen geçersiz kılma:** Access token 15 dakika kendi başına çalışır. Erken durdurmak için Redis'e işaret yazılır ([`AccessRevocationService`](../src/main/java/com/serhat/secondhand/auth/application/AccessRevocationService.java)):

| Ne zaman | Etkisi |
| :--- | :--- |
| Çıkış | Yalnızca o token (`auth:access-token-revoked:{jti}`) |
| Şifre değişikliği, şifre sıfırlama, "tüm oturumları kapat", hesap kapatma | Kullanıcının bütün token'ları (`auth:access-revoked:{userId}`); işlemi yapan cihaz da çıkış yapar |

Aynı kontrol WebSocket bağlantılarında da yapılır. E-posta değiştiren bir endpoint eklenirse o da bütün token'ları iptal etmeli ve yeni adresi önce kodla doğrulamalıdır.

## 4. Google ile giriş

[`OAuth2LoginSuccessHandler`](../src/main/java/com/serhat/secondhand/core/config/OAuth2LoginSuccessHandler.java):

- Google e-postayı doğrulamamışsa giriş reddedilir.
- **Hesap varsa** oturum açılır ve kullanıcı `/?oauth_success=true` adresine döner.
- **Hesap yoksa** kendiliğinden oluşturulmaz. Kısa ömürlü bir `registrationToken` verilir, kullanıcı `/auth/complete` sayfasında eksik bilgileri doldurur. Token adresin `#` kısmındadır; bu kısım sunucuya ve log'lara gitmez.

Başarılı giriş ve çıkışlar `audit_logs` tablosuna yazılır. E-posta yalnızca başarısız giriş ve şifre değişikliği gibi uyarı gereken olaylarda gider.

## 5. Endpoint'ler

| Endpoint | Giriş gerekir mi |
| :--- | :--- |
| `POST /api/v1/auth/register`, `/login`, `/refresh`, `/oauth2/complete` | Hayır |
| `GET /api/v1/auth/oauth2/google` | Hayır |
| `POST /api/v1/auth/passwords/forgot`, `/reset` | Hayır |
| `POST /api/v1/auth/logout`, `/revoke-all-sessions` | Evet |
| `PUT /api/v1/auth/passwords/change` | Evet |

## 6. Herkese açık endpoint'ler

Kural: her şey giriş ister. Bir endpoint'i açmak için controller metoduna `@PublicEndpoint` koyun; ayrı bir URL listesi yoktur.

- Açma, HTTP metoduna ve yola göredir. `GET /api/v1/listings/{id}` açık olsa da `GET /api/v1/listings/my` kapalı kalır.
- Açık endpoint'ler CSRF kontrolünden de muaftır.
- Controller'ı olmayan açık yollar: `/oauth2/**`, `/login/oauth2/**`, `/swagger-ui/**`, `/v3/api-docs/**`, `/ws/**`, `/actuator/health/**`, `/actuator/info`. `/actuator/prometheus` bilerek kapalıdır.
- **CSRF:** token okunabilir bir cookie'dedir, frontend onu `X-XSRF-TOKEN` header'ında geri gönderir.
- Girişsiz istek 401 `UNAUTHORIZED`, yetkisiz istek 403 `FORBIDDEN` alır.

## 7. Başkasının kaydına erişim

URL'deki id'yi değiştirip başkasının kaydını görmek engellenmelidir. Bu kontrol servis katmanındadır:

| Kayıt | Kontrol | Hata |
| :--- | :--- | :--- |
| Sipariş | `OrderValidationService.validateOwnership` | `ORDER_NOT_BELONG_TO_USER` |
| Güvenli buluşma kodu | `OrderMeetupService` | `NOT_AUTHORIZED_FOR_ORDER` |
| Teklif | `OfferValidator` | `OFFER_NOT_ALLOWED` |
| Bildirim | `NotificationService.markAsRead` | `NOTIFICATION_NOT_BELONGS_TO_USER` |
| Sohbet odası | `ChatAuthorizationService.validateRoomParticipant` | Abonelik reddedilir |

Yeni bir endpoint kullanıcıya ait kayıt döndürüyor ya da değiştiriyorsa aynı kontrolü ekleyin.

## 8. Diğer korumalar

- **Şifre:** BCrypt (10).
- **JWT anahtarı:** `JWT_SECRET_KEY`, base64; prod'da en az 32 byte.
- **Header'lar:** CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`; HTTPS'te HSTS ([`SecurityHeadersFilter`](../src/main/java/com/serhat/secondhand/core/security/SecurityHeadersFilter.java)).
- **CORS:** izinli siteler `app.cors.*` ayarından gelir, `*` kullanılmaz.
- **Redis ve Kafka:** yalnızca izin verilen paketlerin sınıfları okunur; saldırganın yerleştirdiği bir kayıt başka bir sınıfı çalıştıramaz.
- **Prod kontrolü:** güvensiz ayarla uygulama açılmaz ([liste](ci-cd-and-deployment-guide.md#3-profiller-ve-prod-security-guard)).
