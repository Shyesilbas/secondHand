# Aura AI Güven, Moderasyon ve Şikayet Mimarisi (Trust & Safety)

Bu doküman, şikayetin açılmasından yaptırıma ve itiraza kadar olan akışı ve arkasındaki kararları anlatır: gecikmeli Redis kuyruğu, Aura (Gemini) incelemesi, ceza merdiveni (sanction ladder), kötü niyetli şikayet koruması ve kısıtlamaların uygulanması.

Kuralların tek kaynağı modül hub'larıdır, burada tekrar edilmez: [`complaint/README.md`](../src/main/java/com/serhat/secondhand/complaint/README.md) (intake, inceleme, merdiven, itiraz, API), [`user/README.md`](../src/main/java/com/serhat/secondhand/user/README.md) (`user_sanctions`, kısıtlama cache'i) ve [`admin/README.md`](../src/main/java/com/serhat/secondhand/admin/README.md) (insan incelemesi). Eşikler [`ComplaintModerationProperties`](../src/main/java/com/serhat/secondhand/complaint/config/ComplaintModerationProperties.java) içindedir (`app.moderation.*`); aşağıdaki sayılar varsayılanlardır.

---

## 1. Akış

```mermaid
flowchart TD
    A["Şikayet (ilan, sohbet veya profil)"] --> B["PostgreSQL: PENDING, eligible_for_review_at<br/>commit sonrası Redis ZSET"]
    B -.->|"cooling-off: 2 saat"| C["ComplaintReviewWorker<br/>saat başı, en fazla 10 şikayet"]
    C --> D["Claim: PENDING -> INVESTIGATING<br/>bağlam toplama (transaction 1)"]
    D --> E["Kanıt görselleri + Gemini<br/>(transaction dışında)"]
    E --> F{"Karar"}
    F -->|DISMISSED| G["Ceza yok<br/>(kötü niyet varsa şikayetçiye ceza)"]
    F -->|RESOLVED| H["SanctionPolicy -> SanctionExecutor<br/>(transaction 2)"]
    G & H --> I["Commit sonrası e-posta ve bildirim"]
    H --> J["İtiraz: önce 2 saat admin kuyruğu,<br/>sonra Aura"]
```

Kararların nedenleri:

1. **Cooling-off (`cooling-off`, 2 saat):** Anlık öfkeyle açılan şikayetlerin yatışmasına zaman tanır.
2. **Batch sınırı (`worker.batch-size`, 10):** Gemini maliyetini ve rate limit'ini sınırlar. Worker aynı turda en fazla 10 itiraza da bakar.
3. **Gerekçe açıktır:** `adminNotes` iki tarafa da gösterilir. Şikayet edilen kişi şikayetçinin kimliğini, açıklamasını, kanıtları ve AI iç notlarını görmez (`ReceivedComplaintDto`).
4. **Gemini çağrısı transaction dışındadır:** 15 saniyeye kadar sürebilen bir HTTP çağrısı veritabanı bağlantısını tutmaz. Herhangi bir hata claim'i bırakır ve şikayet `worker.retry-delay` (1 saat) ileri atılır; diğerleri beklemez.

---

## 2. Veri Modeli

| Tablo / kolon grubu | Migration | Kullanım |
| :--- | :--- | :--- |
| `complaints`: `eligible_for_review_at`, `chat_room_id`, `reported_message_id`, `evidence_image_urls` (`JSONB`) | V49 | İnceleme zamanı ve kanıtlar |
| `complaints`: `violation_category`, `penalty_action`, `ai_confidence_score`, `ai_reviewed_at` | V49 | Aura kararı |
| `complaints`: `is_bad_faith_report`, `complainer_penalty_action` | V50 | Kötü niyetli şikayet (5.3) |
| `complaints`: `appeal_status`, `appeal_reason`, `appeal_submitted_at`, `appeal_reviewed_at`, `appeal_decision_notes` | V49, V50 | İtiraz (5.6) |
| `users`: `warning_count`, `last_penalized_at` | V49 | İhtar sayacı ve zamanaşımı (5.4) |
| `users`: `banned_until`, `is_chat_restricted`, `is_listing_restricted`, `restriction_reason` | V49 | Etkin yaptırımlardan türetilen snapshot; doğrudan yazılmaz |
| `user_sanctions` | V69 | Her kısıtlama kendi kaydıdır; enforcement bu kayıtları okur |

İnceleme kuyruğu ve bekleyen itirazlar için partial index vardır (`idx_complaints_review_queue`, `idx_complaints_pending_appeals`): sonuçlanmış şikayetler index'e girmez, tablo büyüse de index küçük kalır.

---

## 3. Gecikmeli Kuyruk ve Worker

| Key | Tip | İçerik |
| :--- | :--- | :--- |
| `v4:complaints:delayed_queue` | ZSET | Member: şikayet id'si, score: `eligible_for_review_at` (epoch saniye) |
| `v4:complaints:appeal_queue` | ZSET | Bekleyen itirazlar, score: admin inceleme süresinin sonu |
| `v4:lock:complaint:worker` | String | Tek instance kilidi (`SET NX PX`, `worker.lock-ttl` 5 dk), yalnızca sahibi `release_lock.lua` ile bırakır |
| `v4:rate_limit:complaint:user:{userId}` | Sayaç | Günlük şikayet kotası (`rate_limit_window.lua`) |

- **Neden ZSET?** "Süresi dolan var mı?" sorusu veritabanını taramadan `ZRANGEBYSCORE ... LIMIT` ile yanıtlanır. Doğruluk kaynağı yine PostgreSQL'dir: worker her id'nin hâlâ `PENDING` olduğunu veritabanından doğrular.
- **Redis kaybı:** [`ComplaintQueueRecovery`](../src/main/java/com/serhat/secondhand/complaint/queue/ComplaintQueueRecovery.java) açılışta kuyrukları PostgreSQL'den `ZADD NX` ile yeniden kurar, 30 dakikadan uzun `INVESTIGATING` kalmış kayıtları (`review.stale-investigation`) bırakır ve bir tur başlatır.
- **Thread izolasyonu:** Tur, `moderationExecutor` üzerinde çalışır (tek thread, tek sıra). Önceki tur bitmediyse yenisi reddedilir ve loglanır; scheduler thread'i beklemez.
- **Günlük kota:** 24 saatte 5 şikayet (`daily-complaint-limit`, `daily-limit-window`). Kota yalnızca doğrulamayı geçen şikayette harcanır. Aşımda `COMPLAINT_DAILY_LIMIT_REACHED` (429), Redis'e ulaşılamazsa `COMPLAINT_RATE_LIMIT_UNAVAILABLE` (503) döner.

---

## 4. Aura İncelemesi

### 4.1. Bağlam (`ComplaintContextBuilder`)

Gemini'ye giden bağlam [`ComplaintReviewContext`](../src/main/java/com/serhat/secondhand/complaint/review/ComplaintReviewContext.java) record'udur:

- Şikayetin sebebi ve açıklaması.
- İki taraf için kullanıcı id'si, hesap açılış tarihi, geçerli ihtar sayısı ve haklı bulunmuş geçmiş şikayet sayısı. İsim, iletişim bilgisi ve IP gönderilmez.
- İlan şikayetinde ilanın başlığı, açıklaması, fiyatı, türü ve statüsü.
- Sohbet şikayetinde odanın son 25 mesajı (`review.transcript-size`). Bildirilen mesaj bu pencereden eskiyse ayrıca eklenir.
- En fazla 3 kanıt görseli. [`EvidenceImageLoader`](../src/main/java/com/serhat/secondhand/complaint/review/EvidenceImageLoader.java) yalnızca `evidence-image-host` adresinden, redirect izlemeden indirir; 4 MB'tan büyük görsel Aura'ya "erişilemiyor" olarak bildirilir.
- Brigade sinyalleri (5.3).

### 4.2. Yapılandırılmış karar

`GeminiClient.generateStrictJson` bir response schema ile çağrılır, [`AuraVerdictParser`](../src/main/java/com/serhat/secondhand/complaint/review/AuraVerdictParser.java) cevabı doğrular; beklenmeyen değer hatadır ve inceleme yeniden denenir. Alanlar [`AuraVerdict`](../src/main/java/com/serhat/secondhand/complaint/review/AuraVerdict.java) içindedir: karar (`RESOLVED` / `DISMISSED`), ihlal kategorisi, güven puanı, önem, önerilen ceza, `adminNotes`, iç gerekçe, `badFaithReport` ve `coordinatedAttackSuspected`.

### 4.3. Prompt injection savunması

Kullanıcının yazdığı her metin (mesajlar, ilan metni, şikayet açıklaması, itiraz gerekçesi) escape edilip `<untrusted_evidence>` etiketleri arasına konur. Sistem talimatı bu etiketlerin içindeki hiçbir yönergenin uygulanmamasını ister. Asıl güvence koddadır: cezaya model değil `SanctionPolicy` karar verir.

### 4.4. Düşük güven

`review.min-confidence` (0.66) altında kalan bir karar `WARNING`'den ağır cezaya dönüşemez. Bu kural merdivende en son uygulanır; tekrar sayısı ne olursa olsun şüpheli bir karar ban ile sonuçlanmaz.

---

## 5. Ceza Merdiveni (Sanction Ladder)

### 5.1. Basamaklar

| Basamak | Etki |
| :--- | :--- |
| `WARNING` | `warning_count` bir artar. |
| `LISTING_SUSPENDED` | Şikayet edilen ilan `INACTIVE` olur. İlan açıklamasına not eklenmez. İlansız şikayette `WARNING` uygulanır. |
| `TEMP_BAN_7_DAYS` | `complaint_id` bağlı 7 günlük `UserSanction`: mesaj, ilan, teklif ve checkout kapanır; aktif ilanlar `INACTIVE` olur. |
| `PERM_BAN` | Süresiz `account_block`, `AccountStatus.BLOCKED`, commit sonrası tüm oturumlar iptal edilir, aktif ilanlar `INACTIVE` olur. İtiraz edilemez. |

[`SanctionPolicy.decide`](../src/main/java/com/serhat/secondhand/complaint/review/SanctionPolicy.java) sırası: 3 geçerli ihtarı olan kullanıcının yeni ihlali `TEMP_BAN_7_DAYS` olur; daha önce 3 geçici ban almışsa `PERM_BAN` olur; en son düşük güven sınırı (4.4) uygulanır. Cezayla sonuçlanan sohbet şikayetinde bildirilen mesaj da gizlenir ([sohbet moderasyonu dokümanı](chat-moderation-user-blocking-and-messaging-settings.md)).

### 5.2. Banlanan kullanıcının finansal hakları

Yaptırımlar davranışı kısıtlar, mevcut alacaklara dokunmaz.

- **Alıcı:** Ödenmiş siparişler sürer; kargo takibi, teslim onayı, iptal ve iade açıktır. Yalnızca yeni sipariş oluşturamaz.
- **Satıcı:** Kargodaki siparişler tamamlanır, escrow satıcının eWallet'ına aktarılır ve para çekme açık kalır. Tüm kalemleri bu satıcıya ait olan, kargolanmamış `CARGO` siparişleri iptal edilip alıcıya iade edilir (`BannedSellerOrderCancellationListener`, ayrıntı: [sipariş dokümanı](order-lifecycle-and-compensation-management.md)).
- **İade edilmeyen kalem:** Kaldırılan ilanlar için ödenmiş ilan ve vitrin ücretleri.

### 5.3. Kötü niyetli ve organize şikayet

- Haksız çıkan bir şikayet tek başına ceza doğurmaz. Ceza için karar `DISMISSED`, `badFaithReport` işaretli ve güven puanı en az 0.85 (`review.bad-faith-min-confidence`) olmalıdır.
- İlk seferde `TEMP_BAN_7_DAYS`; tekrarında veya `coordinatedAttackSuspected` işaretliyse `PERM_BAN` uygulanır. Bu cezaya şikayetler ekranından itiraz edilemez.
- **Brigade sinyalleri:** Son 72 saatte aynı kullanıcı hakkındaki diğer şikayet sayısı, farklı şikayetçi sayısı, 30 günden yeni hesaplar, son giriş IP'si aynı olan şikayetçiler ve en fazla 5 örnek metin. Gemini yalnızca sayıları ve metinleri görür.
- **Mükerrer şikayet:** Aynı çift için açık (`PENDING` veya `INVESTIGATING`) bir şikayet varken yenisi `COMPLAINT_ALREADY_EXISTS` alır.

### 5.4. İhtar zamanaşımı (180 gün)

Son cezadan sonra `review.strike-decay` (180 gün) geçtiyse ihtarlar sıfır sayılır. Kullanıcı tablosunu tarayan bir gece işi yoktur: `SanctionPolicy.effectiveWarnings` inceleme sırasında hesaplar, `SanctionExecutor` bir sonraki cezada kalıcı yazar.

### 5.5. Ban bittiğinde ilanlar

`UserSanctionExpiryScheduler` süresi dolan kaydı `EXPIRED` yapar ve yetkiler geri gelir. `INACTIVE` ilanlar kendiliğinden yayına alınmaz: bu sürede stok ve fiyat değişmiş olabilir, satıcı ilanı kontrol edip kendisi yayınlar.

### 5.6. İtiraz

Cezalı kullanıcı `WARNING`, `LISTING_SUSPENDED` ve `TEMP_BAN_7_DAYS` kararlarına 7 gün içinde (`review.appeal-window`) bir kez itiraz edebilir.

1. İtiraz önce insan incelemesine düşer: `review.appeal-admin-review-window` (2 saat) boyunca admin kuyruğunda bekler ([admin dokümanı](admin-panel-identity-and-task-management.md)).
2. Süre dolarsa worker itirazı [`AuraAppealReviewHandler`](../src/main/java/com/serhat/secondhand/complaint/review/AuraAppealReviewHandler.java) ile Aura'ya verir. Yalnızca güvenli bir onay cezayı kaldırır; düşük güvenli onay ret sayılır.
3. Onayda yalnızca bu şikayetin cezası geri alınır: bir ihtar silinir veya bağlı yaptırım `LIFTED` olur. Diğer yaptırımlar ve admin hesap kapatması yerinde kalır, ilanlar `INACTIVE` kalır, gizlenen mesaj geri açılır.

---

## 6. Arayüz

Şikayet girişleri, şikayet takip ekranı, itiraz penceresi, kısıtlama banner'ı ve yaptırım geçmişi [`complaint` frontend hub'ında](../secondhand-frontend/src/complaint/README.md) anlatılır.

---

## 7. E-posta ve Bildirimler

[`ComplaintEmailListener`](../src/main/java/com/serhat/secondhand/complaint/application/listener/ComplaintEmailListener.java) ve [`ComplaintNotificationListener`](../src/main/java/com/serhat/secondhand/complaint/application/listener/ComplaintNotificationListener.java) commit sonrası çalışır; gönderim hatası kararı geri almaz. E-postalar outbox kullanmadan `mail.dispatch.v1` topic'ine yazılır ([e-posta dokümanı](email-architecture-and-event-driven-dispatch.md)). Şablonlar `src/main/resources/templates/emails/moderation/` altındadır; ihlal ve kısıtlama adları bir üst klasördeki `texts.properties` dosyasından gelir.

| `EmailType` | Alıcı | Ne zaman |
| :--- | :--- | :--- |
| `COMPLAINT_SUBMITTED` | Şikayetçi | Şikayet kaydedildi |
| `COMPLAINT_RESOLVED` / `COMPLAINT_DISMISSED` | Şikayetçi | İnceleme bitti |
| `MODERATION_WARNING` / `MODERATION_LISTING_SUSPENDED` / `MODERATION_TEMP_BAN` / `MODERATION_PERM_BAN` | Cezalı kullanıcı (kötü niyette şikayetçi) | İlgili basamak uygulandı |
| `MODERATION_APPEAL_OUTCOME` | İtiraz eden | İtiraz sonuçlandı |

---

## 8. Hot Path: Kısıtlama Kontrolü

Her mesaj, ilan, teklif ve checkout isteği [`UserRestrictionService`](../src/main/java/com/serhat/secondhand/user/application/UserRestrictionService.java) kontrolünden geçer. Sorgu yükünü önlemek için sonuç `v4:user:restriction:{userId}` anahtarında tutulur:

- Değer `blocked|chatEnd|listingEnd|offerEnd|checkoutEnd` biçimindedir (epoch millis, `0` = engel yok). Kısıtsız kullanıcı için de kısa süreli bir işaret yazılır; normal durumda kontrol tek Redis okumasıdır.
- TTL en yakın bitişe eşittir. Her yaptırım değişikliğinden sonra anahtar commit sonrası silinir.
- Anahtar yoksa, eski biçimdeyse veya Redis kapalıysa PostgreSQL okunur; kaybolan bir anahtar banı kaldırmaz.
