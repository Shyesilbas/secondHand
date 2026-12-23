# CI/CD, Dağıtım ve Altyapı İşletim Kılavuzu

Bu doküman, **secondHand** platformunun yerel geliştirme altyapısını, Docker yapılandırmasını, ortam değişkenlerini (`.env`), `prod` profili güvenlik kontrollerini ve observability ayarlarını açıklar.

> [!NOTE]
> CI workflow'u ([`ci.yml`](../.github/workflows/ci.yml)) backend birim testleri + JaCoCo kapsama raporunu (`mvn -B verify`), frontend build (`npm run build`) ve [`verify.sh`](../scripts/verify.sh) kontrollerini çalıştırır. `*IntegrationTest` sınıfları Docker altyapısı gerektirdiği için varsayılan `mvn test` dışında tutulur (`-Pintegration-tests` ile çalıştırılır). Aşağıdakiler yerel altyapı, env ve security guard ayarlarını kapsar.

---

## 1. Altyapı ve Servis Bağımlılıkları

[`docker-compose.yml`](../docker-compose.yml) altı servis tanımlar. İlk üçü her zaman açılır; redis-exporter, Prometheus ve Grafana `monitoring` profilindedir ve yalnızca istenince açılır:

| Servis | İmaj | Port (Host:Container) | Kullanım |
| :--- | :--- | :--- | :--- |
| PostgreSQL | `postgres:15-alpine` | `5433:5432` | Veritabanı (`secondhand`), Flyway migration'ları, outbox tabloları. `DB_USER`/`DB_PASSWORD` yoksa `postgres`/`postgres`. |
| Redis | `redis:7-alpine` | `6379:6379` | Stok/kupon Lua rezervasyonları, lock'lar, cache, token blacklist. |
| Kafka | `apache/kafka:3.7.0` | `9092:9092` | KRaft (single node, broker+controller), `KAFKA_NUM_PARTITIONS=3`, replication factor 1. Advertised listener `localhost:9092`. |
| redis-exporter | `oliver006/redis_exporter:v1.67.0-alpine` | yok (iç ağ) | Redis metriklerini Prometheus'a verir. |
| Prometheus | `prom/prometheus:v2.55.1` | `9090:9090` | Backend'i `host.docker.internal:8081` üzerinden toplar; alarmlar `monitoring/prometheus/alerts.yml`. |
| Grafana | `grafana/grafana:11.3.0` | `3000:3000` | Hazır `secondhand-overview` panosu (`monitoring/grafana/`). |

```bash
docker compose up -d        # yalnızca altyapı
docker compose --profile monitoring up -d   # altyapı + izleme
./scripts/start_all.sh [--seed | --seed=<key[,key]|listing|all>] [--monitoring]   # altyapı + backend (mvn spring-boot:run) + frontend (npm run dev)
```

`scripts/start_all.sh` `docker compose` ya da `docker-compose` bulur, `--seed` verilirse `APP_SEED` ortam değişkenini backend'e geçirir, `--monitoring` verilirse izleme servislerini de açar. Kapanırken izleme dahil bütün konteynerleri durdurur. Elle durdururken de profili verin (`docker compose --profile monitoring stop`); profilsiz `stop` izleme konteynerlerini açık bırakır.

> [!WARNING]
> Kafka tek node ve replication factor 1 ile çalışır; bu compose yalnızca geliştirme içindir.

---

## 2. Ortam Değişkenleri (`.env`)

`.env.template` dosyasından `.env` oluşturulur. Şablondaki gruplar:

| Grup | Değişkenler |
| :--- | :--- |
| Database / Redis | `DB_URL`, `DB_USER`, `DB_PASSWORD`, `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` (`prod`'da zorunlu) |
| JWT | `JWT_SECRET_KEY` (**base64** kodlu; decode edilince en az 32 byte) |
| Google OAuth | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_SCOPE`, `REDIRECT_URI`, `ISSUER_URI` |
| Cloudinary | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| Gemini | `GEMINI_API_KEY`, `GEMINI_API_MODEL`, `GEMINI_API_BASE_URL`, `GEMINI_API_FALLBACK_MEMORY_MODEL` (varsayılanlar `application-core.yml` içinde: `gemini-3.1-flash-lite`) |
| Exchange | `EXCHANGE_API_KEY` |
| App | `FRONTEND_URL`, `COOKIE_DOMAIN`, `COOKIE_SECURE`, `CORS_ALLOWED_ORIGINS` |
| İlk admin | `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`, `ADMIN_BOOTSTRAP_FULL_NAME`; `prod`'da varsayılan yoktur, ikisi de verilmezse admin açılmaz |
| Kafka | `KAFKA_BOOTSTRAP_SERVERS` |
| Rate limit | `RATE_LIMIT_ENABLED`, `RATE_LIMIT_AUTH`, `RATE_LIMIT_PAYMENT`, `RATE_LIMIT_GENERAL`, `RATE_LIMIT_AI`, `RATE_LIMIT_WINDOW` |

Rate limit varsayılanları ([`application-app.yml`](../src/main/resources/config/application-app.yml)): payment 10, auth 20, ai 15, general 150 istek / 60 sn; pencere 60 sn. Şablonda yalnızca bir ortamı ayağa kaldırmak için gerekenler vardır.

### Merkezi ayarlar

Zamanlama, kota ve boyut ayarlarının varsayılanı tek yerde, `src/main/resources/config/*.yml` içindedir; her satır `${ORTAM_DEGISKENI:varsayılan}` biçimindedir. Kodda ikinci bir varsayılan tutulmaz. En çok gerekenler:

| Alan | Property | Ortam değişkeni (varsayılan) |
| :--- | :--- | :--- |
| Outbox | `app.outbox.*` | `OUTBOX_POLL_DELAY` (`PT5S`), `OUTBOX_BATCH_SIZE` (`50`), `OUTBOX_PUBLISH_TIMEOUT` (`15s`), `OUTBOX_CLEANUP_CRON`, `OUTBOX_RETENTION_DAYS` (`3`) |
| Kafka topic | `app.kafka.topics.*` | `KAFKA_TOPIC_PARTITIONS` (`3`), `KAFKA_TOPIC_REPLICAS` (`1`; çok broker'lı ortamda yükseltin) |
| Stok | `app.checkout.reservation-ttl-seconds`, `app.inventory.reconciliation.interval` | `CHECKOUT_RESERVATION_TTL_SECONDS` (`900`), `INVENTORY_RECONCILIATION_INTERVAL` (`PT5M`) |
| Oturum | `app.auth.token-cleanup-interval` | `AUTH_TOKEN_CLEANUP_INTERVAL` (`PT5M`) |
| Moderasyon | `app.moderation.*` | `SANCTION_EXPIRY_INTERVAL` (`PT1M`), `MODERATION_WORKER_ENABLED`, `MODERATION_WORKER_CRON` |
| E-posta | `app.email.history.*` | `EMAIL_PURGE_CRON`, `EMAIL_RETENTION_DAYS` (`30`) |
| Üyelik | `app.membership.*` | `MEMBERSHIP_RENEWAL_CRON` |
| Sözleşme | `app.agreements.update-check-interval` | `AGREEMENT_UPDATE_CHECK_INTERVAL` (`PT30M`) |
| Bağlantı havuzu, scheduler | `spring.datasource.hikari.*`, `spring.task.scheduling.*` | `DB_POOL_*`, `SCHEDULING_POOL_SIZE` |
| Güvenlik | `app.auth.cookie.*`, `app.rate-limit.*` | `COOKIE_SECURE` (`false`), `COOKIE_SAME_SITE` (`Lax`), `RATE_LIMIT_TRUSTED_PROXIES`, `MANAGEMENT_SERVER_PORT` |

---

## 3. Profiller ve Prod Security Guard

Varsayılan profil `local`'dir (`spring.profiles.default`). Prod için `SPRING_PROFILES_ACTIVE=prod` verilir; [`application-prod.yml`](../src/main/resources/application-prod.yml) `ddl-auto: validate` ve Flyway (`classpath:db/migration`, `baseline-on-migrate`) kullanır.

[`ProdSecurityGuard`](../src/main/java/com/serhat/secondhand/core/config/ProdSecurityGuard.java) `@PostConstruct` içinde tüm hataları toplar ve biri varsa `IllegalStateException` ile uygulamayı başlatmaz:

1. `jwt.secretKey` boş olamaz, geçerli base64 olmalı ve decode edilince ≥ 32 byte olmalı.
2. `app.rate-limit.enabled = true` olmalı.
3. `management.endpoints.web.exposure.include` içinde `*`, `env`, `configprops`, `beans`, `heapdump`, `threaddump`, `loggers`, `mappings`, `shutdown`, `logfile` bulunamaz.
4. `app.auth.cookie.secure = true` olmalı ve `same-site` boş olamaz.
5. `app.cors.allowed-origins` boş olamaz; `localhost`/`127.0.0.1` içeremez; `allow-credentials=true` iken `*` içeremez.
6. `app.test-endpoints.enabled = false` olmalı.
7. `spring.data.redis.password` (`REDIS_PASSWORD`) boş olamaz.

> [!IMPORTANT]
> `COOKIE_SECURE` varsayılanı `false` olduğu için prod'da `COOKIE_SECURE=true`, `CORS_ALLOWED_ORIGINS` ve `REDIS_PASSWORD` açıkça verilmelidir; aksi halde guard başlangıçta hata verir.

---

## 4. Observability

| Profil | Exposure | Port |
| :--- | :--- | :--- |
| `local` | `health,info,metrics,prometheus` | ayrı management portu `MANAGEMENT_SERVER_PORT` (varsayılan `8081`) |
| `prod` | `health,info,prometheus` | ayrı management portu `MANAGEMENT_SERVER_PORT` (varsayılan `9090`) |

- `/actuator/prometheus` hiçbir profilde 8080'de yayınlanmaz; prod'da management portu yalnızca iç ağdan (Prometheus, probe'lar) erişilebilir olmalıdır.
- Metric'ler `application=<spring.application.name>` tag'i taşır.
- Swagger/OpenAPI: path'ler `/v3/api-docs` ve `/swagger-ui.html`; **prod'da `springdoc.api-docs.enabled=false` ve `swagger-ui.enabled=false`**, yani prod'da erişilemez.

