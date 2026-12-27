# Geliştirici Rehberi

Kurulum adımları [ana README](../README.md#run-it-locally) içindedir. Bu rehber sonrasını anlatır: günlük çalışma, komutlar ve sık görülen sorunlar.

## Başlatma seçenekleri

| Komut | Ne yapar |
| :--- | :--- |
| `./scripts/start_all.sh` | Docker servislerini, backend'i ve frontend'i başlatır |
| `... --seed` | Ayrıca tüm katalog verisini yükler |
| `... --seed=vehicle,books` | Yalnızca verilen katalogları yükler ([key listesi](database-migration-and-seeding-guide.md#katalog-verisi-yükleme)) |
| `... --monitoring` | Prometheus (`:9090`) ve Grafana'yı (`:3000`) da başlatır |
| `... --seller-autopilot` | Claude test hesabının bekleyen kargolarını 5 dakikada bir gönderir |

Parçaları ayrı başlatmak için: `docker compose up -d`, `mvn spring-boot:run` ve `secondhand-frontend/` içinde `npm install && npm run dev`.

| Servis | Yerel port |
| :--- | :--- |
| Frontend / Backend | 5173 / 8080 |
| Backend sağlık kontrolü | 8081 (`/actuator/health`) |
| PostgreSQL / Redis / Kafka | 5433 / 6379 / 9092 |

## Bir değişiklik yaparken

1. Önce modülün `README.md` dosyasını okuyun: kurallar, giriş noktaları ve API listesi oradadır.
2. Backend'de sırayı koruyun: `controller -> service -> validator/policy -> repository -> mapper`. Controller iş kuralı içermez, cevapta JPA entity dönmez.
3. Para, stok ve kimlik kodunda her düzeltmeye, düzeltme olmadan kalan bir unit test ekleyin.
4. Veritabanını yalnızca yeni bir migration ile değiştirin ([nasıl](database-migration-and-seeding-guide.md)).
5. İş kuralı, kolon ya da API değiştiyse modül README'sini ve ilgili `docs/` dosyasını aynı değişiklikte güncelleyin.
6. Kodda, arayüzde ve commit'lerde emoji kullanmayın; ikonlar `lucide-react`'tendir.

## Test ve kontrol

| Komut | Ne yapar |
| :--- | :--- |
| `mvn test` | Backend unit testleri; Docker gerekmez |
| `mvn test -Dtest=<Sınıf>` | Tek test sınıfı |
| `mvn -B verify` | Testler ve kapsama raporu; CI bunu çalıştırır |
| `cd secondhand-frontend && npm test` | Frontend testleri |
| `cd secondhand-frontend && npm run lint && npm run build` | Frontend lint ve build |
| `./scripts/verify.sh` | Dokümanlar, API adresleri, çeviriler, emoji taraması, frontend testleri ve lint |
| `python3 scripts/check_docs.py --changed` | Değişen sınıfları anan ama güncellenmemiş dokümanları listeler |
| `python3 scripts/project_report/build_project_report.py` | Koddaki değerlerden proje raporu PDF'i üretir; önce `pip install -r scripts/project_report/requirements.txt` |

Docker isteyen entegrasyon testleri:

- `mvn test -Pintegration-tests -Dtest=ConcurrentStockAndPaymentIntegrationTest`: geliştirme veritabanındaki stoğu değiştirir, çalıştırmadan önce sorun.
- `mvn test -Pintegration-tests -Dtest=FavoriteListSummaryIntegrationTest`: yazdığını geri alır; veritabanı `TEST_DB_URL` ile seçilir.

CI (`.github/workflows/ci.yml`) her push ve pull request'te backend testlerini, frontend build'ini ve `verify.sh`'i çalıştırır.

## Sık görülen sorunlar

| Belirti | Çözüm |
| :--- | :--- |
| 5433, 6379 veya 9092'ye bağlanamıyor | `docker compose up -d`. Backend yine bağlanamıyorsa `.env` içinde `DB_URL` ve `REDIS_HOST` `localhost` olmalı |
| Girişte JWT anahtarı hatası | `JWT_SECRET_KEY` geçerli base64 değil; `openssl rand -base64 48` ile üretin |
| Açılışta Flyway checksum hatası | [Tek seferlik onarım](database-migration-and-seeding-guide.md#eski-veritabanında-checksum-hatası); önce sorun |
| Yeni migration uygulanmadı | Backend'i yeniden başlatın |
| Aura, görsel yükleme veya Google girişi çalışmıyor | `.env` içindeki `GEMINI_*`, `CLOUDINARY_*` veya `GOOGLE_*` değerini doldurun |
| Eski veri görünüyor | [Cache dokümanı](multi-tier-redis-caching-and-invalidation.md) |
| 429 yanıtı | İstek sınırı doldu; `.env` içindeki `RATE_LIMIT_*` ile ayarlanır |
| Kafka mesajı takıldı, stok tutmuyor | [Operasyon rehberi](operations-runbook.md) |
| Bir hata kodunun anlamı | [Hata kodları](error-handling-and-contract-architecture.md) |

Yerelde e-posta gönderilmez. Doğrulama kodları dahil tüm mesajlar uygulamadaki `/inbox` sayfasında görünür.
