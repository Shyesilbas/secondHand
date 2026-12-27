# Hata yönetimi

Backend'in hatayı nasıl döndüğünü, HTTP durumunu kimin belirlediğini ve frontend'in mesajı nasıl gösterdiğini anlatır.

## 1. Hata cevapları

Bir hata iki yerden gelebilir. Hepsinde `message` ve `error` alanları vardır:

| Kaynak | Ne zaman | Cevap |
| :--- | :--- | :--- |
| Controller / servis (`Result.error(...)` veya exception) | Beklenen iş kuralı, geçersiz istek, yetki, beklenmeyen hata | `ProblemDetail` (RFC 7807, `error` ve `message` dahil) |
| Security filtresi durdurur | Giriş yok, yetki yok, hız sınırı | `error`, `errorCode`, `message`, `path` |

```json
{
  "title": "ORDER_NOT_FOUND",
  "status": 404,
  "detail": "Order not found",
  "message": "Order not found",
  "error": "ORDER_NOT_FOUND",
  "path": "/api/v1/orders/ORD-404"
}
```

```json
{
  "title": "Validation Failed",
  "status": 400,
  "detail": "Input validation failed",
  "message": "Input validation failed",
  "error": "Validation Failed",
  "path": "/api/v1/auth/register",
  "errors": { "email": "must be a well-formed email address" }
}
```

Controller hata gövdesini elle yazmaz: `Result` için [`ResultResponses`](../src/main/java/com/serhat/secondhand/core/result/ResultResponses.java), exception için [`GlobalExceptionHandler`](../src/main/java/com/serhat/secondhand/core/exception/GlobalExceptionHandler.java) kullanılır.

## 2. Hata kodları

Her modülün kodları `ErrorCode` arayüzünü uygulayan bir enum'dadır (`OrderErrorCodes`, `PaymentErrorCodes` ...). Kod, mesaj ve HTTP durumu birlikte yazılır; controller'da durum yazılmaz.

```java
ORDER_NOT_FOUND("ORDER_NOT_FOUND", "Order not found", HttpStatus.NOT_FOUND)
```

[`ErrorCodeStatuses`](../src/main/java/com/serhat/secondhand/core/result/ErrorCodeStatuses.java) açılışta bütün enum'ları okur. İki enum aynı kodu farklı durumla tanımlarsa uygulama açılmaz. Enum'da olmayan bir kod 400 döner.

## 3. Hata ve transaction

Spring normalde yalnızca exception'da transaction'ı geri alır. Bizde `Result.error` dönen `@Transactional` metot da geri alınır; bunu [`ResultRollbackAspect`](../src/main/java/com/serhat/secondhand/core/result/ResultRollbackAspect.java) yapar.

- **İç içe metotlar:** kararı en dıştaki verir. İçteki hata yutulursa işlem commit olur, iletilirse geri alınır.
- **Hatanın kendisini kaydetmek gerekiyorsa** `Result.errorKeepingChanges(...)` dönün. Şu an hatalı buluşma kodu, hatalı şifre sıfırlama kodu ve süresi dolmuş teklif bunu kullanır.
- **`TransactionTemplate`** içinde bu kural çalışmaz; `setRollbackOnly()` çağırmanız gerekir.

## 4. Exception ve HTTP durumu

| Durum | Exception |
| :--- | :--- |
| 400 | `MethodArgumentNotValidException`, `ConstraintViolationException` (alan hataları `errors` içinde), `IllegalArgumentException`, `IllegalStateException`, bozuk JSON, eksik ya da yanlış tipte parametre |
| 401 | `BadCredentialsException` |
| 403 | `AccessDeniedException`, `SecurityException` |
| 404 | `NoResourceFoundException` |
| 405 / 415 | Yanlış HTTP metodu / yanlış `Content-Type` |
| 409 | `ObjectOptimisticLockingFailureException` (`CONCURRENT_MODIFICATION`), `DataIntegrityViolationException` |
| 413 | `MaxUploadSizeExceededException` |
| Kendi durumu | `BusinessException`, `ResultFailureException` |
| 500 | Geri kalan her şey |

Kullanıcının hatası 500 olmamalıdır; yeni bir exception türü gerekiyorsa handler'ını ekleyin.

Mesajlar temizlenir: paket adı, SQL ya da stack trace içeriyorsa yerine genel bir cümle konur, 200 karakterden uzunsa kısaltılır.

## 5. Security filtreleri

Bu hatalar controller'a ulaşmadan oluşur ve [`ErrorResponseWriter`](../src/main/java/com/serhat/secondhand/core/security/ErrorResponseWriter.java) ile yazılır. Kodda `errorCode` alanına bakın.

| Durum | `errorCode` |
| :--- | :--- |
| 401 | `UNAUTHORIZED`, `SESSION_EXPIRED`, `SESSION_REVOKED`, `SESSION_INVALID` |
| 403 | `FORBIDDEN` |
| 429 | `RATE_LIMIT_EXCEEDED` (`retryAfter` saniyesiyle) |
| 503 | `RATE_LIMITER_UNAVAILABLE` |

## 6. Arka plandaki hatalar

| Nerede | Ne olur |
| :--- | :--- |
| Kafka consumer | İki kez daha denenir, sonra mesaj `.DLT` topic'ine gider |
| Outbox | Artan aralıklarla yeniden denenir, sonunda `FAILED` olur ([ayrıntı](redis-and-kafka-architecture.md)) |
| `@Async` metot | Loglanır |
| Redis cache | Bozuk kayıt silinir, veri PostgreSQL'den okunur |

## 7. Frontend

1. [`interceptors.js`](../secondhand-frontend/src/common/services/api/interceptors.js) farklı cevapları aynı alanlara çevirir: `error.userMessage`, `error.errorCode`, `error.validationErrors`.
2. Ekranda mesaj için her zaman `getErrorMessage(error, fallback)` kullanın ([`errorUtils.js`](../secondhand-frontend/src/common/utils/errorUtils.js)). "Request failed with status code 409" gibi teknik metinleri göstermez.
3. Bildirim için `showError(title, message)`. Alan hatalarını (`error.validationErrors`) formda ilgili alanın altında gösterin.

URL'den gelen hata metni ekrana basılmaz (`OAuthErrorPage`); biri sahte mesajlı link hazırlayabilir.
