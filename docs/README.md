# Dokümanlar

Birden çok modülü ilgilendiren konular buradadır. Tek bir modülün kuralları ve API'si kendi `README.md` dosyasındadır (`src/main/java/com/serhat/secondhand/<modül>/`).

## Buradan başlayın

| Doküman | Ne anlatır |
| :--- | :--- |
| [Geliştirici rehberi](getting-started-and-developer-guide.md) | Başlatma, test komutları, sık görülen sorunlar |
| [Ürün](product-overview-and-user-journeys.md) | Kullanıcılar ne yapabilir, alışveriş nasıl ilerler |
| [Veritabanı ve katalog verisi](database-migration-and-seeding-guide.md) | Şema değiştirme, marka/model gibi verileri yükleme |
| [Operasyon rehberi](operations-runbook.md) | Çalışan sistemde sorun çözme |
| [Karar kayıtları](adr/README.md) | Büyük teknik kararların nedenleri |

## Para ve sipariş

| Doküman | Ne anlatır |
| :--- | :--- |
| [Checkout](checkout-pipeline-and-distributed-transaction-flow.md) | Sepetten siparişe kadar olan adımlar ve hata olursa geri alma |
| [Ödeme](payment-strategy-and-provider-extension-guide.md) | Ödeme akışı, yeni provider ekleme |
| [Fiyat, kupon ve kampanya](pricing-coupon-and-campaign-architecture.md) | İndirimlerin hesaplanma sırası ve kimin ödediği |
| [Sipariş](order-lifecycle-and-compensation-management.md) | Sipariş durumları, iptal ve iade |
| [Escrow](escrow-lifecycle-and-state-machine.md) | Paranın bekletilmesi ve satıcıya geçmesi |
| [Güvenli buluşma](safe-meetup-delivery-and-verification.md) | Yüz yüze teslim, kod ve QR doğrulama |
| [Teklif](offer-system-and-concurrency-locks.md) | Pazarlık, karşı teklif, kabul edilen teklifte stok ayırma |

## Stok, Redis ve Kafka

| Doküman | Ne anlatır |
| :--- | :--- |
| [Redis ve Kafka](redis-and-kafka-architecture.md) | İkisinin nerede ve neden kullanıldığı, outbox, topic listesi |
| [Stok](stock-reservation-and-reconciliation.md) | 15 dakikalık ayırma, Redis ile PostgreSQL'in eşitlenmesi |
| [Cache](multi-tier-redis-caching-and-invalidation.md) | Neyin ne kadar saklandığı ve ne zaman silindiği |
| [Görüntülenme ve favori sayıları](social-proof-and-urgency-metrics-architecture.md) | İlandaki "şu kadar kişi baktı" bilgileri |
| [İstek sınırları](rate-limiting-and-throttling-architecture.md) | Rate limit, giriş denemesi sınırı |

## Hesap, iletişim ve AI

| Doküman | Ne anlatır |
| :--- | :--- |
| [Giriş ve güvenlik](auth-jwt-and-security-architecture.md) | Token'lar, Google girişi, yetki kontrolü |
| [Admin paneli](admin-panel-identity-and-task-management.md) | Admin hesapları, görev dağıtımı, yardım talepleri |
| [Sohbet](websocket-stomp-and-chat-architecture.md) | Anlık mesajlaşma ve WebSocket |
| [Engelleme ve mesaj ayarları](chat-moderation-user-blocking-and-messaging-settings.md) | Mesaj gizleme, kullanıcı engelleme, kim mesaj atabilir |
| [Bildirimler](notification-feed-and-broadcast-architecture.md) | Kişisel bildirimler ve duyurular |
| [E-posta](email-architecture-and-event-driven-dispatch.md) | Uygulama içi e-postaların üretilmesi |
| [Aura](aura-ai-and-context-architecture.md) | AI asistanı, ilan araması, kullanıcı belleği |
| [Şikayetler](aura-trust-safety-and-complaint-moderation.md) | İnceleme, yaptırım ve itiraz |
| [Görseller ve döviz kuru](external-integrations-cloudinary-and-exchange.md) | Cloudinary ve ExchangeRate-API |

## Katalog, frontend ve altyapı

| Doküman | Ne anlatır |
| :--- | :--- |
| [Katalog](catalog-and-category-polymorphism.md) | Altı kategorinin modeli ve katalog verisi |
| [Veri modeli](data-model-and-er-diagram.md) | Tablo ilişkileri şemaları |
| [Frontend](frontend-architecture-and-state-management.md) | React yapısı, veri çekme, oturum yenileme |
| [Hata yönetimi](error-handling-and-contract-architecture.md) | Hata cevabının biçimi, kodlar, ekranda gösterme |
| [CI, Docker ve ayarlar](ci-cd-and-deployment-guide.md) | Servisler, ortam değişkenleri, prod kontrolleri |
| [Yük testi sonuçları](load-and-concurrency-test-report.md) | Eşzamanlı alışveriş ve yük testi ölçümleri |
