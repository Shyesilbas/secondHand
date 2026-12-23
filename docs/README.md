# secondHand Mimari Dokümantasyonu (`/docs`)

Bu dizin, modül README'lerinin ötesine geçen, birden fazla modülü kesen mimari konuları anlatır. Modül iş kuralları `src/main/java/com/serhat/secondhand/<module>/README.md` içindedir.

---

## Doküman Haritası

### Başlangıç ve ürün
| Doküman | Kapsam |
| :--- | :--- |
| **[getting-started-and-developer-guide.md](getting-started-and-developer-guide.md)** | İlk kurulum, depo düzeni, günlük çalışma akışı, test ve doğrulama komutları, sık karşılaşılan sorunlar. |
| **[product-overview-and-user-journeys.md](product-overview-and-user-journeys.md)** | Roller, satıcı ve alıcı akışları, teslimat yolları, kupon ve kampanya farkı, teklif, güven mekanizmaları. |

### Para akışı
| Doküman | Kapsam |
| :--- | :--- |
| **[checkout-pipeline-and-distributed-transaction-flow.md](checkout-pipeline-and-distributed-transaction-flow.md)** | Uçtan uca checkout hattı: Sepet doğrulama, Redis Lua 15 dk stok rezervasyonu, çoklu satıcıya sipariş bölme (*order splitting*), eWallet/provider ödemesi, escrow blokesi ve iki yönlü compensation (*rollback/compensation*). |
| **[payment-strategy-and-provider-extension-guide.md](payment-strategy-and-provider-extension-guide.md)** | Payment Strategy Pattern, Hexagonal Port & Adapter (`PaymentProviderPort`), Open/Closed prensibi ve yeni provider ekleme. |
| **[pricing-coupon-and-campaign-architecture.md](pricing-coupon-and-campaign-architecture.md)** | `PriceCalculationEngine` hesaplama sırası, satıcı kampanyaları, kupon tipleri ve audience'ları, Redis Lua kupon limiti ve redemption. |
| **[order-lifecycle-and-compensation-management.md](order-lifecycle-and-compensation-management.md)** | Sipariş state machine'i, kargo ve Safe Meetup, kalem bazlı iptal/iade compensation ve otomasyon scheduler'ları. |
| **[escrow-lifecycle-and-state-machine.md](escrow-lifecycle-and-state-machine.md)** | Escrow state machine'i, 72 saatlik otomatik tamamlama, Transactional Outbox ve satıcı eWallet aktarımı. |
| **[safe-meetup-delivery-and-verification.md](safe-meetup-delivery-and-verification.md)** | Safe Meetup, SHA-256 OTP & QR doğrulama, brute-force kilidi (`VERIFICATION_LOCKED`) ve 24 saatlik otomatik tamamlama. |
| **[offer-system-and-concurrency-locks.md](offer-system-and-concurrency-locks.md)** | Teklif (pazarlık) state machine'i, ilan başına tek kabul (satır kilidi + DB kontrolü), counter-offer zinciri, kabul edilen teklifin ödeme süresince stok tutması. |

### Stok, Redis ve Kafka
| Doküman | Kapsam |
| :--- | :--- |
| **[redis-and-kafka-architecture.md](redis-and-kafka-architecture.md)** | Redis (cache, Lua script'leri, idempotency, rate limiting) ve Kafka (Transactional Outbox, consumer idempotency, topic'ler, DLT). |
| **[stock-reservation-and-reconciliation.md](stock-reservation-and-reconciliation.md)** | Redis in-memory stok rezervasyonu, 15 dk anti-hoarding TTL, PostgreSQL reconciliation ve drift auto-healing. |
| **[multi-tier-redis-caching-and-invalidation.md](multi-tier-redis-caching-and-invalidation.md)** | Multi-tier Redis cache (`v4:`), Jackson `@class` serialization güvenliği, cache bazında TTL ve invalidation matrisi. |
| **[social-proof-and-urgency-metrics-architecture.md](social-proof-and-urgency-metrics-architecture.md)** | 24 saatlik Redis ZSET tekil görüntüleme penceresi, 15 dk checkout stok tutma, 12 saatlik favori cache'i ve frontend anti-polling kuralları. |
| **[rate-limiting-and-throttling-architecture.md](rate-limiting-and-throttling-architecture.md)** | Çok katmanlı hız sınırlama: Dağıtık Redis Lua fixed-window (`RateLimitingFilter`), IP sahtecilik koruması (`ClientIpResolver`), iki aşamalı login throttling (`LoginAttemptService`) ve domain kilitleri. |

### Kimlik, iletişim ve AI
| Doküman | Kapsam |
| :--- | :--- |
| **[auth-jwt-and-security-architecture.md](auth-jwt-and-security-architecture.md)** | Stateless JWT ve refresh token rotation, Google OAuth2 SSO, OWASP security header'ları, Prod Security Guard, RBAC, IDOR ve kriptografi. |
| **[admin-panel-identity-and-task-management.md](admin-panel-identity-and-task-management.md)** | İzole yönetici kimliği (`admins`, `ADM-YYYY-NNNN`), ayrı HttpOnly çerez oturumu (`sh_admin_at`/`sh_admin_rt`), 2 saatlik insan-öncelikli itiraz SLA'sı, müsaitlik durumuna göre otomatik görev ataması, sipariş ve ödeme kayıtlarından açılan yardım talepleri ve aylık performans takibi. |
| **[websocket-stomp-and-chat-architecture.md](websocket-stomp-and-chat-architecture.md)** | Spring WebSocket + STOMP, HttpOnly cookie handshake, channel seviyesinde JWT, IDOR korumalı room subscription ve sohbet içi teklif. |
| **[chat-moderation-user-blocking-and-messaging-settings.md](chat-moderation-user-blocking-and-messaging-settings.md)** | Sohbet moderasyonu mesaj gizleme (tombstone), kısıtlama UI kilidi, karşılıklı kullanıcı engelleme, engellenen kullanıcılar listesi ve global/ilan bazlı `canSendMessage` ayarı. |
| **[notification-feed-and-broadcast-architecture.md](notification-feed-and-broadcast-architecture.md)** | Kişisel bildirimler, sistem broadcast'leri, unified feed projection (`NotificationFeedRepository`), WebSocket live push ve badge cache eviction. |
| **[email-architecture-and-event-driven-dispatch.md](email-architecture-and-event-driven-dispatch.md)** | Event-driven e-posta gönderimi: `mail.dispatch.v1`, `EmailKafkaProducer`/`EmailKafkaConsumer`, template'ler ve idempotency. |
| **[aura-ai-and-context-architecture.md](aura-ai-and-context-architecture.md)** | Aura AI asistanı: Gemini entegrasyonu, SSE streaming, context adapter'ları, otonom arama planlaması (`AuraListingSearchOrchestrator`), kullanıcı belleği ve güvenlik sınırları. |
| **[aura-trust-safety-and-complaint-moderation.md](aura-trust-safety-and-complaint-moderation.md)** | Aura AI otonom şikayet moderasyonu: 2 saatlik cooling-off kuyruğu, kanıt görselleri, sanction ladder, brigade/bad-faith sinyalleri, appeal ve kısıtlama cache'i. |
| **[external-integrations-cloudinary-and-exchange.md](external-integrations-cloudinary-and-exchange.md)** | Cloudinary (görsel depolama & CDN) ve ExchangeRate-API (2 saatlik Redis cache'li döviz kuru). |

### Katalog, veri ve altyapı
| Doküman | Kapsam |
| :--- | :--- |
| **[catalog-and-category-polymorphism.md](catalog-and-category-polymorphism.md)** | 6 vertical'da JPA polymorphism, `AbstractListingService` (Template Method), `ListingValidationEngine`, 317 dosyalık JSON katalog verisi ve kategoriye özel katalog kurallarına linkler. |
| **[database-migration-and-seeding-guide.md](database-migration-and-seeding-guide.md)** | Flyway versiyonlama ve DDL kuralları, `--app.seed` key'leri ve grupları, seed sınıflarının görevleri, upsert + prune yaşam döngüsü. |
| **[ci-cd-and-deployment-guide.md](ci-cd-and-deployment-guide.md)** | Docker Compose servisleri (Postgres, Redis, Kafka, Prometheus, Grafana), environment variable'lar (`.env`), merkezi ayar tablosu, Prod Security Guard ve Actuator/Prometheus. |
| **[frontend-architecture-and-state-management.md](frontend-architecture-and-state-management.md)** | React 19 SPA mimarisi, React Query v5 server-state yönetimi, Axios 401 sessiz refresh kuyruğu (*mutex queue*), client depolama güvenliği, Apple/Spotify tier tasarım tokens ve dual-sync WebSocket. |
| **[error-handling-and-contract-architecture.md](error-handling-and-contract-architecture.md)** | Dual-track hata modeli (`ProblemDetail` + `ResultResponses`), HTTP durum haritalaması (`ErrorCodeStatuses`), frontend güvenli hata çözme (`errorUtils`) ve Axios katmanı. |
| **[operations-runbook.md](operations-runbook.md)** | Arıza müdahale prosedürleri: `FAILED` outbox event'lerini yeniden kuyruğa alma, DLT inceleme, Redis/PostgreSQL stok farkı, Flyway checksum, prod başlangıç hatası ve scheduler'lar. |
| **[load-and-concurrency-test-report.md](load-and-concurrency-test-report.md)** | API, concurrency (oversell, double-spend, idempotency, RTR replay) ve 150/300/1000-VU `k6` yük testi sonuçları, yakalanan rollback bug fix'i ve performans optimizasyon karşılaştırması. |
| **[data-model-and-er-diagram.md](data-model-and-er-diagram.md)** | Para/sipariş hattı, kullanıcı-ilan etkileşimi ve polymorphic listing için Mermaid ER diyagramları. |
| **[adr/README.md](adr/README.md)** | Mimari Karar Kayıtları: outbox, Redis Lua stok, kalem bazlı escrow, payment provider stratejisi, HttpOnly cookie oturumu, değiştirilmez Flyway ([0001](adr/0001-transactional-outbox-with-polling.md), [0002](adr/0002-redis-lua-stock-reservation.md), [0003](adr/0003-item-level-escrow.md), [0004](adr/0004-payment-provider-port-and-strategy.md), [0005](adr/0005-httponly-cookie-jwt-sessions.md), [0006](adr/0006-immutable-flyway-migrations.md)). |

---

## Temel Mimari Prensipler

Ayrıntılar ve kod referansları [redis-and-kafka-architecture.md](redis-and-kafka-architecture.md) içindedir.

1. **Atomik Redis Lua script'leri:** Stok rezervasyonu ve reconciliation, kupon limiti ve rate limiting; satır kilidi beklemeden tek atomik çağrı.
2. **Transactional Outbox:** `payment_outbox_events`, `order_outbox_events`, `escrow_outbox_events`; event ana kayıtla aynı transaction'da yazılır, worker'lar Kafka'ya at-least-once gönderir.
3. **Event-driven yan etkiler (Kafka):** `payment.completed.v1`, `escrow.released.v1`, `mail.dispatch.v1` topic'lerini dinleyen consumer'lar `processed_kafka_events` ile tekrar eden mesajları atlar.
4. **TTL'li Redis kilitleri:** Aktif vitrin süresi (`v4:listing:showcase:active:{listingId}`); süresi dolan veri için scheduler taraması gerekmez.
