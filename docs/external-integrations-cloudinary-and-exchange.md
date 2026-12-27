# Görsel yükleme ve döviz kuru

Platformun kullandığı iki dış servisi anlatır: görseller için Cloudinary, kurlar için ExchangeRate-API. Gemini [Aura belgesindedir](aura-ai-and-context-architecture.md).

## 1. Görseller (Cloudinary)

`POST /api/v1/images/upload` dosyayı Cloudinary'ye yükler ve adresini döner. Frontend bu adresi ilanla ya da profille birlikte kaydeder; dosyanın kendisi bizde saklanmaz. Kod: [`CloudinaryService`](../src/main/java/com/serhat/secondhand/cloudinary/application/CloudinaryService.java).

| Kural | Hata |
| :--- | :--- |
| Dosya boş olamaz | `IMAGE_EMPTY` (400) |
| JPEG, PNG, GIF ya da WebP olmalı | `IMAGE_TYPE_NOT_ALLOWED` (400) |
| En çok 10 MB | `IMAGE_TOO_LARGE` (413) |

Görsel en çok 800×600'e küçültülür; format ve kaliteyi Cloudinary seçer.

**Silme endpoint'i yoktur.** Hangi görseli kimin yüklediği kaydedilmediği için silme, başkasının görselini silmeye izin verirdi. Kullanılmayan görseller Cloudinary'de kalır. Silme eklenecekse önce bu sahiplik kaydı tutulmalıdır.

## 2. Döviz kuru (ExchangeRate-API)

`GET /api/v1/exchange-rates/{from}/{to}` TRY, USD ve EUR arasındaki kuru döner. Kod: [`ExchangeRateService`](../src/main/java/com/serhat/secondhand/exchange/application/ExchangeRateService.java).

- Kur Redis'te 2 saat saklanır (`payment:exchangeRates`).
- Dış servise bağlanmak için 5, cevap için 10 saniye beklenir. Olmazsa `EXCHANGE_SERVICE_UNAVAILABLE` (503) döner.
- Başka bir para birimi 400 alır.
- API anahtarı servis adresinin içindedir; hata mesajı bu yüzden log'a yazılmaz.

## 3. Ayarlar

| Değişken | Servis |
| :--- | :--- |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary |
| `EXCHANGE_API_KEY` | ExchangeRate-API |
