# Operasyon Rehberi

Çalışan sistemde bir şey ters gittiğinde izlenecek adımlar. Komutlar yerel Docker içindir; prod'da kendi erişiminizi kullanın.

> [!WARNING]
> Outbox, `escrows` ve `ewallet` tabloları para tutar. Elle `UPDATE` atmadan önce satırları `SELECT` ile görün ve yedek alın.

| Belirti | Bölüm |
| :--- | :--- |
| Ödeme alındı ama stok düşmedi ya da satıcıya para geçmedi | 1 |
| Aynı mesaj için tekrar tekrar hata logu | 2 |
| Ürün "stokta yok" görünüyor ama kimse almamış | 3 |
| Uygulama açılmıyor | 4 |
| Zamanlanmış bir iş çalışmıyor | 5 |

**İzleme:** `/actuator/health` ve `/actuator/prometheus` ayrı porttadır: yerelde 8081, prod'da 9090 (`MANAGEMENT_SERVER_PORT`). Grafana ve Prometheus `./scripts/start_all.sh --monitoring` ile açılır. Alarm kuralları `monitoring/prometheus/alerts.yml` içindedir.

## 1. Gönderilmemiş event (outbox)

Ödeme ve sipariş event'leri önce bir tabloya yazılır, 5 saniyede bir Kafka'ya gönderilir. 10 başarısız denemeden sonra satır `FAILED` olur ve siz müdahale edene kadar kalır.

| Tablo | Gecikirse ne olur |
| :--- | :--- |
| `payment_outbox_events` | Stok düşmez, ödeme bildirimi gitmez |
| `escrow_outbox_events` | Satıcıya para geçmez |
| `order_outbox_events` | Uygulama içinde etkisi yoktur, dış sistemler içindir |

**1. Nedenini bulun.** Diğer iki tablo için de aynıdır:
```sql
SELECT id, status, attempt_count, last_error, created_at
FROM payment_outbox_events
WHERE status IN ('PENDING', 'FAILED')
ORDER BY created_at;
```

Hepsi `PENDING` ise büyük olasılıkla Kafka kapalıdır: `docker logs --tail 100 secondhand_kafka_dev`. Uygulama logunda `Outbox event not sent` arayın.

**2. Nedeni giderin**, yoksa aynı hata tekrar eder.

**3. Yeniden gönderin.** Admin panelindeki outbox sayfasından ya da API ile (`PAYMENT`, `ORDER` veya `ESCROW`, büyük harfle):
```bash
curl -X POST -b cookies.txt -H "X-XSRF-TOKEN: <csrf>" \
  http://localhost:8080/api/v1/admin/outbox/PAYMENT/<event-id>/requeue
```
Yalnızca `FAILED` satırlar gönderilebilir, diğerleri `409` döner. API kullanılamıyorsa:
```sql
UPDATE payment_outbox_events
SET status = 'PENDING', attempt_count = 0, next_attempt_at = now(), last_error = NULL
WHERE status = 'FAILED' AND id = '<event-id>';
```

> [!IMPORTANT]
> Aynı event iki kez giderse ikincisi atlanır, ama bu kayıt 3 gün tutulur. 3 günden eski bir event'i göndermeden önce ödemenin veya escrow'un işlenmediğinden emin olun.

**Alarm önerisi:** `secondhand_outbox_events{status="FAILED"} > 0`. Ayrıntı: [Redis ve Kafka](redis-and-kafka-architecture.md).

## 2. İşlenemeyen Kafka mesajı (DLT)

Bir mesaj 1 saniye arayla 2 kez daha denenir, sonra `<topic>.DLT` topic'ine taşınır. Bu, `payment.completed.v1`, `escrow.released.v1` ve `mail.dispatch.v1` için geçerlidir. Mesajın header'ında asıl hata yazar:

```bash
docker exec secondhand_kafka_dev /opt/kafka/bin/kafka-console-consumer.sh \
  --bootstrap-server localhost:9092 --topic escrow.released.v1.DLT \
  --from-beginning --timeout-ms 5000 --property print.headers=true
```

Mesajlar kendiliğinden geri dönmez. Nedeni giderdikten sonra:

- **Outbox satırı duruyorsa** satırı yukarıdaki SQL ile `PENDING` yapın. Bu satırlar `PROCESSED` olduğu için API kabul etmez; koşuldaki durumu `PROCESSED` yazın.
- **Satır silinmişse** (3 günden eski) mesajı asıl topic'e elle gönderin. Önce `processed_kafka_events` tablosunda anahtarına bakın (ör. `escrow:release:{escrowId}`); kayıt varsa zaten işlenmiştir.

`order.cancelled.v1` ve `order.refunded.v1` uygulama içinde dinlenmez. `payment.failed.v1` ve `payment.refunded.v1` ise tanımlıdır ama kullanılmaz.

## 3. Redis ile PostgreSQL stoğu farklı

Kısa süreli fark normaldir; bir görev 5 dakikada bir düzeltir. Sürüyorsa:

1. Logda `[STOCK RECONCILIATION]` arayın: görev çalışıyor mu, ilanı atlıyor mu?
2. İki tarafı karşılaştırın:
   ```bash
   docker exec secondhand_redis_dev redis-cli KEYS "v4:inventory:*:<listing-id>*"
   docker exec secondhand_redis_dev redis-cli GET "v4:inventory:stock:<listing-id>"
   ```
   ```sql
   SELECT listing_id, available_quantity FROM inventory WHERE listing_id = '<listing-id>';
   ```
3. Redis değerini elle değiştirmeyin; nedenini bulup hata olarak kaydedin ([stok nasıl çalışır](stock-reservation-and-reconciliation.md)).

Prod'da `KEYS` yerine `SCAN` kullanın.

## 4. Uygulama açılmıyor

- **Flyway checksum hatası:** eski veritabanında [tek seferlik onarım](database-migration-and-seeding-guide.md#eski-veritabanında-checksum-hatası) gerekir. Yeni veritabanında çıkıyorsa biri eski bir migration'ı değiştirmiştir: `git log -- src/main/resources/db/migration`.
- **Prod'da `IllegalStateException`:** `ProdSecurityGuard` eksik güvenlik ayarlarını mesajda sayar. Liste: [ci-cd-and-deployment-guide.md](ci-cd-and-deployment-guide.md), bölüm 3.
- **Açılıyor ama admin paneline girilemiyor:** prod'da hazır admin hesabı yoktur. `ADMIN_BOOTSTRAP_EMAIL` ve `ADMIN_BOOTSTRAP_PASSWORD` tanımlayıp yeniden başlatın. Hesap yalnızca `admins` tablosu boşken açılır.

## 5. Zamanlanmış işler

Bir iş aynı anda tek sunucuda çalışır. Çalışmıyor görünüyorsa kilidi başka bir sunucu tutuyor olabilir; süre dolunca devam eder.

| Sınıf | Ne yapar | Ne zaman |
| :--- | :--- | :--- |
| `OrderCompletionScheduler` | Siparişleri ilerletir, tamamlar, süresi geçenleri iptal eder | 5 dk |
| `StockReservationReconciliationScheduler` | Stok farkını düzeltir | 5 dk (`app.inventory.reconciliation.interval`) |
| `OutboxWorker` (3 tablo) | Event'leri Kafka'ya gönderir | 5 sn (`app.outbox.poll-delay`) |
| `OutboxHousekeepingScheduler` | 3 günden eski gönderilmiş event'leri siler | Her gece 03:00 (`app.outbox.cleanup.cron`) |
| `TokenCleanupScheduler` | Süresi dolan oturumları temizler | 5 dk (`app.auth.token-cleanup-interval`) |
| `UserSanctionExpiryScheduler` | Süresi biten yaptırımları kaldırır | 1 dk (`app.moderation.sanction-expiry-interval`) |
| `ComplaintReviewWorker` | Şikayetleri Aura'ya inceletir | Saat başı (`app.moderation.worker.cron`) |
| `EmailPurgeScheduler` | Eski uygulama içi e-postaları siler | Günlük (`app.email.history.purge-cron`) |
| `MembershipScheduler` | Premium üyeliği yeniler ya da bitirir | Günlük (`app.membership.renewal-cron`) |

## 6. Ücretler ve komisyon duyurusu

| Ayar | Varsayılan | Anlamı |
| :--- | :--- | :--- |
| `COMMISSION_EFFECTIVE_FROM` | 2026-11-22 | Komisyonun başladığı tarih |
| `SHIPPING_FEE` | 49,90 | Kargo ücreti |
| `FREE_SHIPPING_THRESHOLD` | 1000 | Bu tutardan itibaren kargoyu satıcı öder; 0 kapatır |
| `SYSTEM_ACCOUNT_EMAIL` | system@secondhand.internal | Platform hesabı |

- **Komisyon duyurusu:** admin oturumuyla `POST /api/v1/admin/announcements/commission` bir kez çağrılır ve kaç kişiye gideceğini döner. Daha önce alanlar atlanır. Tekrar çağıracaksanız öncekinin bitmesini bekleyin, yoksa çift gidebilir.
- **Platform hesabı eksiye düşebilir.** Kupon payı komisyondan önce ödenir. Bakiyeyi `ewallet` tablosundan izleyin.
