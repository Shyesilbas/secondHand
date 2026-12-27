# Canlı sohbet (WebSocket)

Sohbet mesajlarının ve bildirimlerin sayfa yenilenmeden nasıl ulaştığını ve kimin neyi dinleyebildiğini anlatır. Modül özeti: [chat/README.md](../src/main/java/com/serhat/secondhand/chat/README.md).

## 1. Bir mesajın yolu

1. Tarayıcı `/ws` adresine bağlanır. Kimlik `sh_at` cookie'sinden alınır.
2. Açık odayı dinlemeye başlar: `/topic/chat/{roomId}`.
3. Mesaj REST ile gönderilir (`POST /api/v1/chats/messages`), **önce veritabanına yazılır**, sonra odayı dinleyenlere iletilir.
4. Alıcıya ayrıca uygulama içi [bildirim](notification-feed-and-broadcast-architecture.md) gider.

WebSocket üzerinden göndermek de mümkündür (`/app/chat.sendMessage`), ama frontend bunu kullanmaz.

## 2. Adresler

| Adres | Yön | Ne için |
| :--- | :--- | :--- |
| `/app/chat.sendMessage` | Gönderme | Mesaj |
| `/app/chat.markAsRead` | Gönderme | Okundu işareti; yalnızca kaydedilir, karşı tarafa bildirilmez |
| `/app/chat.joinRoom`, `/app/chat.leaveRoom` | Gönderme | Bağlantıya açık odayı yazar, siler |
| `/topic/chat/{roomId}` | Dinleme | Oda mesajları |
| `/user/{userId}/notifications` | Dinleme | Kişisel bildirimler |
| `/topic/notifications` | Dinleme | Herkese giden duyurular |

## 3. Kim neyi yapabilir?

HTTP güvenlik filtreleri yalnızca bağlantı açılırken çalışır. Bu yüzden her WebSocket komutu ayrıca kontrol edilir ([`WebSocketSecurityConfig`](../src/main/java/com/serhat/secondhand/core/config/WebSocketSecurityConfig.java)):

- **Bağlanma:** geçerli ve iptal edilmemiş bir token ister.
- **Dinleme:** yalnızca üyesi olunan oda, kendi bildirimleri ve duyurular dinlenebilir. Başka her adres ve `*` gibi kalıplar reddedilir.
- **Gönderme:** yalnızca `/app/` altına. Kimse doğrudan `/topic`'e yazıp sahte mesaj üretemez.
- **Çıkış ya da ban:** açık bağlantı bir sonraki komutta reddedilir. Bağlantı o anda kesilmez; kullanıcı yeni bir şey yapana kadar dinlediği odadan mesaj almaya devam edebilir.
- Gönderen kimliği token'la uyuşmayan mesaj loglanır ve atılır; client'a hata dönmez.

Yalnızca `CORS_ALLOWED_ORIGINS` listesindeki siteler bağlanabilir.

## 4. Birden çok sunucu

İki kullanıcı farklı sunuculara bağlı olabilir. Her mesaj Redis'teki `v4:ws:fanout` kanalından bütün sunuculara yayılır, her sunucu kendi bağlantılarına iletir. Redis kapalıysa mesaj yalnızca aynı sunucudaki kullanıcılara anında ulaşır; diğerleri sayfayı açınca veritabanından görür.

## 5. Bağlantı koparsa

[`useStompConnection.js`](../secondhand-frontend/src/common/hooks/useStompConnection.js) giderek uzayan aralıklarla (1 saniyeden 30 saniyeye) en fazla 10 kez yeniden bağlanır. Kopukken gelen mesajlar tekrar gönderilmez, bu yüzden bağlanınca mesajlar REST ile yeniden okunur.

## 6. Odalar

- İki kişi arasında ilan başına bir, ilansız bir oda olur. Aynı anda iki istek gelirse ikisi de aynı odayı alır (`ChatRoomRepository.lockConversation`). Oda açan yeni bir kod aynı kilidi almalıdır.
- Oda silmek yalnızca silen kişinin listesinden kaldırır; yeni mesaj gelince geri görünür.
- Silinen mesajın yerine "silindi" yazısı kalır; metin şikayet incelemesi için saklanır.
- Teklif taşıyan mesajlar kart olarak görünür ve her okumada teklifin güncel durumunu gösterir. Sohbetten teklif vermek de normal `POST /api/v1/offers` isteğidir.

Mesajın hangi durumda gönderilemeyeceği: [engelleme ve mesaj ayarları](chat-moderation-user-blocking-and-messaging-settings.md).
