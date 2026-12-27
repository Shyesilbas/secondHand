# Mesaj gizleme, engelleme ve mesaj ayarları

Bir kullanıcının ne zaman mesaj gönderemeyeceğini ve engellemenin neleri kapattığını anlatır. Modül özetleri: [chat](../src/main/java/com/serhat/secondhand/chat/README.md) · [user](../src/main/java/com/serhat/secondhand/user/README.md). Tablolar V54 ile eklendi.

## 1. Mesaj neden gönderilemez?

| Neden | Hata | Kim açabilir |
| :--- | :--- | :--- |
| Taraflardan biri diğerini engelledi | `USER_BLOCKED` | Engelleyen |
| Satıcı bu ilanda mesajı kapattı | `CHAT_DISABLED_BY_SELLER` | Satıcı, ilan düzenleme |
| Karşı taraf mesaj almayı kapattı (ilansız sohbet) | `CHAT_DISABLED_BY_USER` | O kullanıcı, profil ayarları |
| Kullanıcının sohbeti kısıtlandı | `ACCOUNT_RESTRICTED_CHAT` | Süre dolunca ya da [itirazla](aura-trust-safety-and-complaint-moderation.md) |

Bu kurallar yeni sohbette de açık sohbette de geçerlidir. Sohbet ekranı nedeni `ChatRoomDto.messagingDisabled` ve `messagingDisabledReason` alanlarından okur.

## 2. Mesaj almayı kapatma

- **Genel ayar:** profil sayfasındaki "Mesaj almaya izin ver" (`users.can_send_message`, `GET/PATCH /api/v1/users/me/settings`).
- **İlan ayarı:** ilan formundaki kutu (`listings.can_send_message`). Yeni ilanda satıcının genel ayarıyla başlar, istediği zaman değiştirilir.

İkisi de varsayılan olarak açıktır.

## 3. Engelleme

Engelleme iki yönlü çalışır: kim kimi engellemiş olursa olsun iki taraf da birbirini görmez.

| Konu | Sonuç |
| :--- | :--- |
| Arama, kategori, vitrin, ilan detayı | Birbirlerinin ilanlarını görmezler |
| Profil ve ilan listesi | 403: `USER_BLOCKED_YOU` ya da `USER_BLOCKED_BY_YOU` |
| Sohbet, teklif, sepet, checkout | Kapanır |
| Takip | İki yönde de silinir |
| **Devam eden sipariş** | Etkilenmez; kargo, teslim, iade ve ödeme normal sürer |

Engellenen kişi diğerinin profilini açınca "Bu kullanıcı sizi engelledi" yazısını ve isterse onu da engelleyebileceği düğmeyi görür. Her taraf yalnızca kendi engelini kaldırabilir. Engellenenler profil sayfasında listelenir.

| Endpoint | Ne yapar |
| :--- | :--- |
| `POST /api/v1/users/{userId}/block` | Engeller |
| `DELETE /api/v1/users/{userId}/block` | Engeli kaldırır |
| `GET /api/v1/users/{userId}/block-status` | Kim kimi engellemiş |
| `GET /api/v1/users/me/blocked-users` | Engellediklerim |

Kullanıcılar arasında yeni bir işlem eklerken `UserBlockService.requireNotBlocked` çağırın; liste sorgularında `getMutuallyHiddenUserIds` kullanın.

## 4. Kural ihlali yüzünden gizlenen mesaj

Şikayet edilen mesaj cezayla sonuçlanırsa mesaj silinmez, gizlenir (`messages.removed_by_moderation`). İçeriği client'a gönderilmez; sohbette yerine "Bu mesaj topluluk kuralları ihlali nedeniyle sistem tarafından silindi." yazısı çıkar. Metin veritabanında kalır, çünkü itiraz incelemesinde gerekir. İtiraz kabul edilirse mesaj geri görünür.

## 5. Kısıtlı kullanıcıda ekranlar

`GET /api/v1/users/me/restriction` kullanıcının ne yapamayacağını döner. Frontend'de `useRestrictionFlags()` ilgili düğmeleri kapatır:

| Alan `false` ise | Kapanan |
| :--- | :--- |
| `canSendMessages` | Mesaj kutusu, "Satıcıya yaz" |
| `canCreateListings` | İlan oluşturma; sayfa açılırsa form yerine `RestrictionBanner` çıkar |
| `canMakeOffers` | Teklif ve karşı teklif |
| `canCheckout` | Sepete ekleme, satın alma |

Düğmeyi kapatmak yalnızca kolaylıktır; asıl kontrol backend'dedir.
