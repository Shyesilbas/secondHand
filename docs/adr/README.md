# Mimari Karar Kayıtları (ADR)

Büyük teknik kararlar ve nedenleri. Kayıtlar kod yazıldıktan sonra hazırlandı, yani hepsi bugün uygulanan kararlardır.

| ADR | Karar | Durum |
| :--- | :--- | :--- |
| [0001](0001-transactional-outbox-with-polling.md) | Kafka event'leri önce veritabanına yazılır, sonra gönderilir | Kabul edildi |
| [0002](0002-redis-lua-stock-reservation.md) | Stok ayırma Redis'te, kalıcı stok PostgreSQL'de | Kabul edildi |
| [0003](0003-item-level-escrow.md) | Bekletilen para sipariş başına değil ürün başına tutulur | Kabul edildi |
| [0004](0004-payment-provider-port-and-strategy.md) | Her ödeme provider'ı ortak bir arayüzün arkasında ayrı sınıftır | Kabul edildi |
| [0005](0005-httponly-cookie-jwt-sessions.md) | Oturum token'ları `HttpOnly` cookie'dedir, tarayıcı kodu okuyamaz | Kabul edildi |
| [0006](0006-immutable-flyway-migrations.md) | Çalışmış bir migration dosyası değiştirilmez | Kabul edildi |

## Yeni kayıt eklemek

Sıradaki numarayı alın, şablonu doldurun ve tabloya ekleyin. Karar değişirse eski kaydı silmeyin, durumunu `Yerine geçildi (ADR-XXXX)` yapın.

```markdown
# ADR-XXXX: Başlık

- **Durum:** Önerildi | Kabul edildi | Yerine geçildi (ADR-YYYY)
- **Kapsam:** etkilenen modüller

## Bağlam
Hangi problem ve hangi kısıt vardı.

## Karar
Ne seçildi, tek paragraf.

## Sonuçlar
Kazanılanlar ve kabul edilen maliyetler.

## Kod Referansları
Kararı uygulayan sınıflar ve doküman linkleri.
```
