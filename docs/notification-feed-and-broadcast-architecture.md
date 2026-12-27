# Bildirimler

Uygulama içi bildirimin nasıl oluştuğunu, saklandığını ve anında nasıl ulaştığını anlatır. Modül özeti: [notification/README.md](../src/main/java/com/serhat/secondhand/notification/README.md).

## 1. İki tür bildirim

| Tür | Tablo | Örnek |
| :--- | :--- | :--- |
| Kişisel | `notifications` | Teklif geldi, sipariş kargolandı |
| Duyuru | `notification_events` (tek satır) ve `notification_event_reads` (kim okudu) | Bütün kullanıcılara giden mesaj |

Duyuru her kullanıcı için ayrı satır yazmaz; yalnızca okuyanlar kaydedilir.

## 2. Bildirim nasıl gönderilir?

Servisler [`NotificationEventPublisher`](../src/main/java/com/serhat/secondhand/notification/application/NotificationEventPublisher.java) çağırır: kişisel için `publishDispatch`, duyuru için `publishBroadcast`. Metinler [`NotificationTemplateCatalog`](../src/main/java/com/serhat/secondhand/notification/template/NotificationTemplateCatalog.java) içindedir.

Bildirim, işlemin commit'inden sonra ayrı bir thread'de kaydedilir ve [WebSocket](websocket-stomp-and-chat-architecture.md) ile iletilir:

- İşlem geri alınırsa bildirim oluşmaz.
- Bildirim hatası asıl işlemi etkilemez.
- Kullanıcı çevrimdışıysa bildirimi sayfayı açınca görür.

Başlıca gönderenler:

| Modül | Sınıf | Ne zaman |
| :--- | :--- | :--- |
| Teklif | `OfferEmailNotificationService` | Teklif geldi, yanıtlandı, süresi doldu |
| Sohbet | `ChatNotificationService` | Yeni mesaj |
| Ödeme | `PaymentNotificationService` | Ödeme sonucu |
| Takip | `NewListingNotificationListener` | Takip edilen satıcı ilan verdi |
| Favori | `PriceDropNotificationListener` | Favorideki ilanın fiyatı düştü (mail de gider) |
| Moderasyon | `ComplaintNotificationListener`, `UserSanctionNotificationListener` | Şikayet sonucu, kısıtlama |

Türlerin tam listesi `NotificationType` enum'undadır.

## 3. Endpoint'ler

| Endpoint | Ne yapar |
| :--- | :--- |
| `GET /api/v1/notifications` | Kişisel bildirimler ve duyurular tek listede (`unreadOnly` filtresi) |
| `GET /api/v1/notifications/unread-count` | Okunmamış sayısı |
| `PUT /api/v1/notifications/{id}/read` | Birini okundu yapar |
| `PUT /api/v1/notifications/read-all` | Hepsini okundu yapar |

Başkasının bildirimi okundu yapılamaz (`NOTIFICATION_NOT_BELONGS_TO_USER`). `AGREEMENT_UPDATED` türü listede ve sayıda görünmez.

## 4. Bilinen sınırlar

- Kuyruk ya da outbox yoktur. Commit ile gönderim arasında uygulama kapanırsa bildirim kaybolur.
- `dedupKey` yalnızca log içindir; aynı bildirim iki kez istenirse iki kez oluşur.
- Kullanıcı kayıt olmadan önce yayınlanmış duyurular da okunmamış sayılır.
