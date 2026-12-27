# CI, ayarlar ve prod

Yerel servisleri, ortam değişkenlerini ve uygulamayı prod ayarlarıyla açmak için gerekenleri anlatır. Bilgisayarınızda ilk kurulum için [başlangıç kılavuzuna](getting-started-and-developer-guide.md) bakın.

CI ([`ci.yml`](../.github/workflows/ci.yml)) her değişiklikte backend testlerini (`mvn -B verify`), frontend build'ini, [`verify.sh`](../scripts/verify.sh) kontrollerini ve proje raporunu çalıştırır. Docker isteyen `*IntegrationTest` sınıfları CI'da çalışmaz.

## 1. Servisler

[`docker-compose.yml`](../docker-compose.yml) yalnızca geliştirme içindir (Kafka tek sunuculudur, veri kopyalanmaz):

| Servis | Port | Ne için |
| :--- | :--- | :--- |
| PostgreSQL 15 | 5433 | Asıl veri |
| Redis 7 | 6379 | Cache, stok ayırma, lock, hız sınırı |
| Kafka 3.7 | 9092 | Modüller arası event |
| Prometheus | 9090 | Metrikler, yalnızca izleme açıkken |
| Grafana | 3000 | Panolar, yalnızca izleme açıkken |
| redis-exporter | — | Redis metrikleri, yalnızca izleme açıkken |

```bash
docker compose up -d                        # veritabanı, Redis, Kafka
docker compose --profile monitoring up -d   # izleme ile birlikte
./scripts/start_all.sh                      # hepsi, backend ve frontend ile birlikte
```

İzleme servislerini durdururken de `--profile monitoring` verin; vermezseniz açık kalırlar.

## 2. Ortam değişkenleri

`.env.template` dosyasını `.env` olarak kopyalayıp doldurun.

| Grup | Değişkenler |
| :--- | :--- |
| Veritabanı, Redis, Kafka | `DB_URL`, `DB_USER`, `DB_PASSWORD`, `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `KAFKA_BOOTSTRAP_SERVERS` |
| Oturum | `JWT_SECRET_KEY` (base64, en az 32 byte) |
| Google girişi | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_SCOPE`, `REDIRECT_URI`, `ISSUER_URI` |
| Cloudinary | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| Gemini | `GEMINI_API_KEY`, `GEMINI_API_MODEL`, `GEMINI_API_BASE_URL`, `GEMINI_API_FALLBACK_MEMORY_MODEL` |
| Döviz kuru | `EXCHANGE_API_KEY` |
| Adres ve cookie | `FRONTEND_URL`, `COOKIE_DOMAIN`, `COOKIE_SECURE`, `CORS_ALLOWED_ORIGINS` |
| İlk admin | `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`, `ADMIN_BOOTSTRAP_FULL_NAME` |
| Hız sınırı | `RATE_LIMIT_*` ([varsayılanlar](rate-limiting-and-throttling-architecture.md)) |

Diğer bütün ayarların varsayılanı `src/main/resources/config/*.yml` içindedir ve her satır `${DEGISKEN:varsayılan}` biçimindedir; kodda ikinci bir varsayılan tutulmaz. En çok değiştirilenler:

| Alan | Değişken (varsayılan) |
| :--- | :--- |
| Outbox | `OUTBOX_POLL_DELAY` (`PT5S`), `OUTBOX_BATCH_SIZE` (`50`), `OUTBOX_PUBLISH_TIMEOUT` (`15s`), `OUTBOX_RETENTION_DAYS` (`3`) |
| Kafka topic | `KAFKA_TOPIC_PARTITIONS` (`3`), `KAFKA_TOPIC_REPLICAS` (`1`; birden çok Kafka sunucusunda yükseltin) |
| Stok | `CHECKOUT_RESERVATION_TTL_SECONDS` (`900`), `INVENTORY_RECONCILIATION_INTERVAL` (`PT5M`) |
| Moderasyon | `MODERATION_WORKER_ENABLED`, `MODERATION_WORKER_CRON`, `SANCTION_EXPIRY_INTERVAL` (`PT1M`) |
| E-posta | `EMAIL_PURGE_CRON`, `EMAIL_RETENTION_DAYS` (`30`) |
| Üyelik, sözleşme | `MEMBERSHIP_RENEWAL_CRON`, `AGREEMENT_UPDATE_CHECK_INTERVAL` (`PT30M`) |
| Oturum temizliği | `AUTH_TOKEN_CLEANUP_INTERVAL` (`PT5M`) |
| Bağlantı havuzu, zamanlayıcı | `DB_POOL_*`, `SCHEDULING_POOL_SIZE` |
| Cookie, proxy, yönetim portu | `COOKIE_SAME_SITE` (`Lax`), `RATE_LIMIT_TRUSTED_PROXIES`, `MANAGEMENT_SERVER_PORT` |

## 3. Profiller ve Prod Security Guard

Varsayılan profil `local`'dir. Prod için `SPRING_PROFILES_ACTIVE=prod` verin.

Prod'da [`ProdSecurityGuard`](../src/main/java/com/serhat/secondhand/core/config/ProdSecurityGuard.java) ayarları kontrol eder. Biri bile yanlışsa uygulama açılmaz ve bütün hataları birlikte yazar:

- `JWT_SECRET_KEY` geçerli base64 ve en az 32 byte.
- Hız sınırı açık.
- `COOKIE_SECURE=true` ve `same-site` dolu.
- `CORS_ALLOWED_ORIGINS` dolu; `localhost` yok; cookie gönderimi açıkken `*` yok.
- `REDIS_PASSWORD` dolu.
- `/actuator` altında `env`, `beans`, `heapdump`, `loggers` gibi hassas uçlar kapalı.

`COOKIE_SECURE` varsayılan olarak `false`'tur, prod'da mutlaka verin. Şema prod'da da Flyway ile güncellenir.

## 4. İzleme

| Profil | Açık uçlar | Port |
| :--- | :--- | :--- |
| `local` | `health`, `info`, `metrics`, `prometheus` | 8081 |
| `prod` | `health`, `info`, `prometheus` | 9090 |

Bu port uygulamanın portundan ayrıdır (`MANAGEMENT_SERVER_PORT`) ve prod'da yalnızca iç ağdan erişilebilir olmalıdır. Swagger (`/swagger-ui.html`) prod'da kapalıdır. Alarmlar ve sorun giderme: [operasyon runbook'u](operations-runbook.md).
