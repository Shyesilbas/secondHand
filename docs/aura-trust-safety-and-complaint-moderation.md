# Şikayet ve moderasyon

Bir şikayetin nasıl incelendiğini, hangi cezanın ne zaman verildiğini ve nasıl itiraz edildiğini anlatır.

Süre ve eşikler `app.moderation.*` ayarlarıdır ([`ComplaintModerationProperties`](../src/main/java/com/serhat/secondhand/complaint/config/ComplaintModerationProperties.java)); aşağıdakiler varsayılan değerlerdir. Modül özetleri: [complaint](../src/main/java/com/serhat/secondhand/complaint/README.md) · [user](../src/main/java/com/serhat/secondhand/user/README.md) · [admin](../src/main/java/com/serhat/secondhand/admin/README.md).

## 1. Akış

```mermaid
flowchart TD
    A["Şikayet: ilan, sohbet ya da profil"] --> B["2 saat bekler"]
    B --> C["Aura inceler (saat başı, en çok 10 şikayet)"]
    C --> D{"Haklı mı?"}
    D -->|Hayır| E["Ceza yok"]
    D -->|Evet| F["Ceza uygulanır"]
    E & F --> G["İki tarafa e-posta ve bildirim"]
    F --> H["İtiraz: 2 saat admin, sonra Aura"]
```

- **Neden 2 saat bekliyoruz?** Anlık öfkeyle açılan şikayetler yatışsın diye.
- **Kim neyi görür?** Karar gerekçesi iki tarafa da gösterilir. Şikayet edilen kişi şikayetçinin kim olduğunu, açıklamasını ve kanıtlarını görmez.
- **Sınır:** bir kullanıcı 24 saatte en çok 5 şikayet açabilir (`COMPLAINT_DAILY_LIMIT_REACHED`). Aynı kişi için açık şikayeti varken yenisini açamaz (`COMPLAINT_ALREADY_EXISTS`).

## 2. İnceleme nasıl çalışır?

Asıl kayıt PostgreSQL'dedir; Redis yalnızca sıradaki şikayetleri zamanına göre tutar (`v4:complaints:delayed_queue`, itirazlar `v4:complaints:appeal_queue`). Redis silinirse açılışta kuyruk veritabanından yeniden kurulur ([`ComplaintQueueRecovery`](../src/main/java/com/serhat/secondhand/complaint/queue/ComplaintQueueRecovery.java)).

- Birden çok sunucu varsa inceleme yalnızca birinde çalışır (`v4:lock:complaint:worker`).
- Gemini'ye istek veritabanı transaction'ı dışında gider; 15 saniye sürebilen bir istek bağlantıyı tutmaz.
- İnceleme hata verirse şikayet 1 saat sonra yeniden denenir, diğerleri beklemez. 30 dakikadan uzun yarım kalan inceleme açılışta sıraya döner.

## 3. Aura neye bakar?

- Şikayetin nedeni ve açıklaması.
- İki tarafın hesap yaşı, geçerli ihtar sayısı ve daha önce haklı bulunmuş şikayetler. **Ad, iletişim bilgisi ve IP gönderilmez.**
- İlan şikayetinde ilanın metni ve fiyatı; sohbet şikayetinde son 25 mesaj ve bildirilen mesaj.
- En çok 3 kanıt görseli. Yalnızca Cloudinary'den indirilir; 4 MB'tan büyüğü okunmaz.
- Aynı kişi hakkında son 72 saatte açılan diğer şikayetler (bölüm 5).

Aura karar, ihlal türü, güven puanı ve gerekçe döner. Beklenmeyen bir cevap hata sayılır ve inceleme yeniden denenir.

**Güvenlik:** Kullanıcının yazdığı metinler Aura'ya "güvenilmeyen kanıt" olarak verilir; içindeki talimatlar uygulanmaz. Ayrıca cezayı Aura değil, koddaki kurallar (`SanctionPolicy`) belirler.

## 4. Cezalar

| Ceza | Etkisi |
| :--- | :--- |
| `WARNING` | Bir ihtar |
| `LISTING_SUSPENDED` | Şikayet edilen ilan yayından kalkar (ilan yoksa ihtar verilir) |
| `TEMP_BAN_7_DAYS` | 7 gün mesaj, ilan, teklif ve satın alma kapanır; ilanlar yayından kalkar |
| `PERM_BAN` | Hesap kapanır, oturumlar sonlanır, ilanlar kalkar. İtiraz edilemez |

[`SanctionPolicy`](../src/main/java/com/serhat/secondhand/complaint/review/SanctionPolicy.java) kuralları:

1. 3 geçerli ihtarı olanın yeni ihlali 7 günlük ban olur.
2. Daha önce 3 geçici ban almış olan kalıcı ban alır.
3. **Aura'nın güveni 0,66'nın altındaysa ihtardan ağır ceza verilmez.** Bu kural diğerlerini geçersiz kılar.
4. Son cezadan 180 gün sonra ihtarlar sıfırlanır.

Cezayla sonuçlanan sohbet şikayetinde bildirilen mesaj da gizlenir ([ayrıntı](chat-moderation-user-blocking-and-messaging-settings.md)).

**Banlanan kullanıcının parası:** ceza mevcut alacaklara dokunmaz.

- Alıcıysa ödenmiş siparişleri sürer; teslim onayı, iptal ve iade açıktır.
- Satıcıysa kargodaki siparişler tamamlanır, parası cüzdanına geçer ve çekebilir. Kargolanmamış siparişleri iptal edilir, alıcıya iade edilir.
- Yayından kalkan ilanlar için ödenmiş ilan ve vitrin ücreti geri verilmez.

Ban bitince yetkiler geri gelir ama ilanlar kendiliğinden yayına dönmez; fiyat ve stok değişmiş olabileceği için satıcı kontrol edip kendisi yayınlar.

## 5. Kötü niyetli şikayet

Haksız çıkan şikayet tek başına ceza getirmez. Aura şikayetin kötü niyetli olduğundan en az 0,85 eminse şikayetçi 7 gün ban alır; tekrarında ya da organize saldırıda kalıcı ban. Bu cezaya şikayetler ekranından itiraz edilemez.

Organize saldırı işaretleri: 72 saat içinde aynı kişiye çok sayıda şikayet, 30 günden yeni hesaplar, aynı IP'den giren şikayetçiler. Aura yalnızca sayıları ve en çok 5 örnek metni görür.

## 6. İtiraz

`WARNING`, `LISTING_SUSPENDED` ve `TEMP_BAN_7_DAYS` cezalarına 7 gün içinde bir kez itiraz edilebilir.

1. İtiraz 2 saat [admin](admin-panel-identity-and-task-management.md) kuyruğunda bekler.
2. Admin üstlenmezse Aura karar verir. Emin olmadığı bir onay ret sayılır.
3. Kabul edilirse yalnızca bu şikayetin cezası kalkar ve gizlenen mesaj geri açılır. İlanlar yayına kendiliğinden dönmez.

## 7. E-postalar

Karar kaydedildikten sonra gönderilir; gönderim hatası kararı etkilemez. Şablonlar `src/main/resources/templates/emails/moderation/` altındadır.

| `EmailType` | Kime | Ne zaman |
| :--- | :--- | :--- |
| `COMPLAINT_SUBMITTED` | Şikayetçi | Şikayet alındı |
| `COMPLAINT_RESOLVED` / `COMPLAINT_DISMISSED` | Şikayetçi | İnceleme bitti |
| `MODERATION_WARNING`, `MODERATION_LISTING_SUSPENDED`, `MODERATION_TEMP_BAN`, `MODERATION_PERM_BAN` | Ceza alan | Ceza uygulandı |
| `MODERATION_APPEAL_OUTCOME` | İtiraz eden | İtiraz sonuçlandı |

## 8. Kısıtlama nasıl uygulanır?

Aura'nın ve adminlerin verdiği her kısıtlama `user_sanctions` tablosunda ayrı bir kayıttır. Mesaj, ilan, teklif ve satın alma isteklerinde [`UserRestrictionService`](../src/main/java/com/serhat/secondhand/user/application/UserRestrictionService.java) bu kayıtlara bakar.

Her istekte veritabanına gitmemek için sonuç Redis'te tutulur (`v4:user:restriction:{userId}`) ve kısıtlama değişince silinir. Redis kapalıysa veritabanı okunur; kaybolan bir Redis kaydı banı kaldırmaz. `users` tablosundaki `banned_until` gibi kolonlar yalnızca özettir, elle değiştirmeyin.
