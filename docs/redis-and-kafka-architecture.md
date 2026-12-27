# Redis ve Kafka

Redis'i ve Kafka'yı ne için kullandığımızı, key ve topic listesini ve mesajların nasıl güvenle gönderildiğini anlatır.

- **PostgreSQL** asıl kayıttır.
- **Redis** hızlı ve anlık işler içindir: cache, stok ayırma, çift ödeme kontrolü, istek sınırları.
- **Kafka** ödeme bittikten sonra yapılabilecek işleri taşır: kalıcı stok düşümü, satıcı ödemesi, bildirim, e-posta.

## 1. Redis key'leri

Kodun doğrudan yazdığı bütün key'ler [`RedisKeys`](../src/main/java/com/serhat/secondhand/core/redis/RedisKeys.java) sınıfındadır. Spring cache adları ve süreleri [cache belgesindedir](multi-tier-redis-caching-and-invalidation.md).

| Key | Ne tutar | Ayrıntı |
| :--- | :--- | :--- |
| `v4:inventory:stock:*`, `v4:inventory:reservation:*`, `v4:inventory:holds:*`, `v4:inventory:pending:*` | Stok ve ayırmalar | [stok](stock-reservation-and-reconciliation.md) |
| `v4:payment:idempotency:{key}` | İşlenen ya da tamamlanan ödeme | [ödeme](payment-strategy-and-provider-extension-guide.md) |
| `v4:payment:otp_fail:{userId}` | Yanlış ödeme kodu sayısı | [hız sınırları](rate-limiting-and-throttling-architecture.md) |
| `v4:coupon:usage:global:{CODE}`, `v4:coupon:usage:user:{CODE}:{userId}` | Kupon kullanım sayısı | [fiyat](pricing-coupon-and-campaign-architecture.md) |
| `v4:listing:active_viewers:{listingId}`, `v4:listing:view:dedup:*`, `v4:cart:in_cart_users:{listingId}` | "Şu an bakanlar" ve sepet sayıları | [sosyal kanıt](social-proof-and-urgency-metrics-architecture.md) |
| `v4:user:restriction:{userId}` | Kullanıcının etkin kısıtlamaları | [moderasyon](aura-trust-safety-and-complaint-moderation.md) |
| `v4:complaints:delayed_queue`, `v4:complaints:appeal_queue`, `v4:lock:complaint:worker` | Şikayet ve itiraz kuyrukları | [moderasyon](aura-trust-safety-and-complaint-moderation.md) |
| `v4:ai:budget:daily:*`, `v4:ai:summary:*` | Günlük Gemini bütçesi, özet sayaçları | [Aura](aura-ai-and-context-architecture.md) |
| `ratelimit:*`, `v4:rate_limit:*` | İstek sayaçları | [hız sınırları](rate-limiting-and-throttling-architecture.md) |
| `auth:login-fail:*`, `auth:access-revoked:*`, `auth:admin-access-revoked:*`, `auth:access-token-revoked:*`, `auth:pwreset:requests:*` | Giriş hataları, iptal edilen oturumlar | [oturum](auth-jwt-and-security-architecture.md) |
| `v6:catalog:locations:*` | İl, ilçe, mahalle listesi | [cache](multi-tier-redis-caching-and-invalidation.md) |
| `v4:lock:scheduler*` | Zamanlanmış işlerin kilidi (ShedLock) | [core/README.md](../src/main/java/com/serhat/secondhand/core/README.md) |

`v4:ws:fanout` bir key değil, sunucular arası [WebSocket mesaj](websocket-stomp-and-chat-architecture.md) kanalıdır.

Birden çok adımı bölünmeden yapması gereken işler Lua script'idir (`src/main/resources/scripts/`). Bu key'lerin adını değiştirmek canlı veriyi (ayrılmış stok, iptal edilmiş oturum) kaybettirir; `RedisKeysTest` adları sabitler.

## 2. Kafka topic'leri

| Topic | Kim gönderir | Kim dinler | Ne yapar |
| :--- | :--- | :--- | :--- |
| `payment.completed.v1` | `PaymentOutboxWorker` | `InventoryKafkaConsumer` | Kalıcı stoğu düşer, bitince ilanı `SOLD` yapar |
| `payment.completed.v1` | `PaymentOutboxWorker` | `PaymentCompletedKafkaConsumer` | İlan ücretinde ilanı yayına alır, ödeyene bildirim gönderir |
| `escrow.released.v1` | `EscrowOutboxWorker` | `EscrowKafkaConsumer` | Satıcının cüzdanına parayı ekler |
| `mail.dispatch.v1` | `EmailKafkaProducer` | `EmailKafkaConsumer` | [E-postayı](email-architecture-and-event-driven-dispatch.md) uygulama içi kutuya yazar |
| `order.cancelled.v1`, `order.refunded.v1` | `OrderOutboxWorker` | yok | Dış sistemler için yayınlanır |

`payment.failed.v1` ve `payment.refunded.v1` topic'leri açılır ama kullanılmaz. Partition ve replica sayısı: `app.kafka.topics.partitions` (3), `app.kafka.topics.replicas` (1).

## 3. Mesaj nasıl kaybolmaz? (outbox)

Veritabanına yazıp hemen Kafka'ya göndermek risklidir: biri başarılı, diğeri başarısız olabilir. Bunun yerine gönderilecek mesaj, işin kendisiyle aynı transaction'da bir tabloya yazılır (`payment_outbox_events`, `order_outbox_events`, `escrow_outbox_events`). Bir worker bu satırları gönderir.

1. Worker 5 saniyede bir (`app.outbox.poll-delay`) sırası gelmiş en fazla 50 `PENDING` satırı alır.
2. Her satırı kendi transaction'ında kilitler, gönderir ve onayı en fazla 15 saniye bekler.
3. Başarılıysa `PROCESSED` yapar. Değilse bekleyip yeniden dener: 10, 20, 40, 80, 160 saniye, sonra 5 dakikada bir.
4. 10 denemeden sonra satır `FAILED` olur ve kendiliğinden yeniden denenmez. Ne yapılacağı [runbook](operations-runbook.md)'tadır.

Bu davranış tek yerdedir: [`OutboxWorker`](../src/main/java/com/serhat/secondhand/core/outbox/OutboxWorker.java). Üç worker yalnızca kendi mesajını hazırlar. Okunamayan mesaj da hata sayılır, atlanmaz. Gönderilmiş satırlar her gece 03:00'te, 3 günlükse silinir (`app.outbox.cleanup.retention-days`); `FAILED` satırlar kalır.

`mail.dispatch.v1` outbox kullanmaz.

## 4. Mesaj iki kez gelirse?

Kafka aynı mesajı birden çok kez iletebilir. Her consumer işe başlarken `processed_kafka_events` tablosuna bir kayıt ekler; kayıt zaten varsa mesajı atlar. Kayıt, işin kendisiyle aynı transaction'dadır: iş başarısız olursa kayıt da geri alınır ve mesaj yeniden işlenebilir.

| Consumer | Kayıt adı |
| :--- | :--- |
| `InventoryKafkaConsumer` | `inventory:payment:{paymentId}` |
| `PaymentCompletedKafkaConsumer` | `payment:completed:{paymentId}` |
| `EscrowKafkaConsumer` | `escrow:release:{escrowId}` |
| `EmailKafkaConsumer` | `mail:dispatch:{eventId}` |

Bu kayıtlar da 3 gün sonra silinir. Daha eski bir mesajı elle yeniden göndermek işi ikinci kez yaptırır.

## 5. Mesaj işlenemezse?

Consumer 1 saniye arayla iki kez daha dener. Yine olmazsa mesaj `<topic>.DLT` topic'ine gider (`payment.completed.v1.DLT`, `escrow.released.v1.DLT`, `mail.dispatch.v1.DLT`). DLT'yi okuyan kod yoktur, elle bakılır. Bozuk bir mesaj diğerlerini durdurmaz.

Ayarlar: `spring.kafka.*` → `config/application-core.yml`; topic, group ve outbox → `config/application-app.yml`. Kod: [`KafkaConfig`](../src/main/java/com/serhat/secondhand/core/config/KafkaConfig.java).
