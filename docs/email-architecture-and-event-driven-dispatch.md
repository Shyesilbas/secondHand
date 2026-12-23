# Bağımsız ve Event-Driven E-Posta Mimarisi

Bu doküman, **secondHand** platformundaki e-posta gönderim altyapısının JVM içi bellek bağımlılıklarından kurtarılarak **Apache Kafka tabanlı, consumer tarafında idempotent** bir mimariye dönüştürülmesini detaylandırmaktadır. Modül özeti: [`email/README.md`](../src/main/java/com/serhat/secondhand/email/README.md).

---

## 1. Mimari Dönüşümün Amacı ve Kapsamı

### Eski Mimari ve Riskleri (In-Memory Spring ApplicationEvents)
* **Veri Kaybı Riski:** Domain servisleri Spring'in JVM içi `ApplicationEventPublisher`'ı üzerinden olay fırlatıyordu. Sunucunun yeniden başlaması (crash/deploy) anında henüz işlenmemiş mailler kayboluyordu.
* **Sıkı Bağlantı (Tight Coupling):** Domain servisleri (`PaymentNotificationService`, `UserNotificationService`) mail metnini ve HTML'i kendileri üretiyordu; bir cümleyi değiştirmek için doğru servisi bulmak gerekiyordu.
* **Yatay Ölçekleme:** Retry ve rate limiting tek bir JVM heap'ine bağımlıydı; Kafka consumer group ile iş node'lar arasında paylaşılır.

---

## 2. Yeni Event-Driven Dağıtık Mimari

```
[ Domain Katmanı (Payment / Order / User / Offer) ]
                        │
                        ▼ (EmailEvent: template, alıcı, veri)
             [ EmailEventPublisher ]
                        │
                        ▼ (JSON Serialization)
             [ EmailKafkaProducer ]
                        │
                        ▼ (async send, key = recipientEmail)
       ┌──────────────────────────────────────────────┐
       │ Kafka Topic: `mail.dispatch.v1` (3 partition) │
       └──────────────────────────────────────────────┘
                        │
                        ▼ (Consumer Group: `mail-dispatch-consumers`)
             [ EmailKafkaConsumer ]
                        │
       ┌────────────────┴────────────────────────┐
       ▼                                         ▼
[ Atomic Idempotency Check ]           [ Thymeleaf Template Engine ]
(processed_kafka_events DB)           (emails/payments/receipt.html, vb.)
       │                                         │
       └────────────────┬────────────────────────┘
                        │
                        ▼
                [ EmailSender ]
                        │
       ┌────────────────┴────────────────────────┐
       ▼                                         ▼
[ emails tablosu (SENT) ]               [ Kafka retry / DLT ]
(uygulama içi gelen kutusu)   (hata durumunda)
```

SMTP gönderimi yoktur: e-postalar yalnızca kullanıcının uygulama içi gelen kutusuna yazılır (`GET /api/v1/emails/my-emails`; ayrıca `/my-emails/{email-type}`, `PATCH /{id}/read`, `GET /unread-count`, `DELETE /{email-id}`, `DELETE /`). `emails` kayıtları [`EmailPurgeScheduler`](../src/main/java/com/serhat/secondhand/email/application/scheduler/EmailPurgeScheduler.java) ile her gün 02:00'de 30 günden eskiyse silinir.

---

## 3. Temel Bileşenler ve Sözleşmeler

### A. Olay Sözleşmesi (`MailDispatchKafkaEvent.java`)
```java
public record MailDispatchKafkaEvent(
        UUID eventId,
        Long recipientUserId,
        String recipientEmail,
        String subject,
        EmailTemplate template,
        Map<String, Object> templateVariables,
        LocalDateTime createdAt
) {}
```
`template` hem şablon dosyasını hem `EmailType` ve `EmailPriority` değerlerini belirler. Alanların veya `EmailTemplate` sabitlerinin adı değişirse, eski biçimde kuyrukta bekleyen mesajlar işlenemez ve DLT'ye düşer; böyle bir sürüm kuyruk boşken yayınlanmalıdır.

### B. Producer (`EmailKafkaProducer.java`)
* `mail.dispatch.v1` konusuna olayları asenkron yazar (`KafkaConfig.MAIL_DISPATCH_TOPIC`; partition sayısı `app.kafka.topics.partitions`, varsayılan 3).
* Partition key `recipientEmail`'dir (null ise `eventId`); aynı alıcının mailleri aynı partition'da sıralı işlenir.
* `EmailEventPublisher.publish` olayı oluştururken her çağrıda yeni `eventId` (`UUID.randomUUID()`) üretir ve `templateVariables`'ı event data'sından `ObjectMapper.convertValue` ile çıkarır, alıcının adını `userName` olarak ekler ve konu satırını `EmailTexts.subject` ile üretir. `recipient` null ise olay loglanıp atlanır.

### C. Atomik Consumer (`EmailKafkaConsumer.java`)
* `@Transactional` bir `@KafkaListener`'dır (group: `app.kafka.consumer.mail-group`, `mail-dispatch-consumers`).
* `processed_kafka_events` tablosunda `mail:dispatch:{eventId}` anahtarı ile `insertIfNotExists` (atomik insert-on-conflict) idempotency denetimi yapar; kayıt zaten varsa olay atlanır.
* İçeriği `EmailTemplateService.render` üretir: `EmailTemplate.path()` dosyasını Thymeleaf ile işler. Şablon veya metin anahtarı eksikse exception fırlatılır; yarım mail gönderilmez.
* `recipientUserId` ile kullanıcıyı bulur (bulunamazsa `user = null` ile devam eder) ve `PENDING` bir `Email` oluşturup `EmailSender.sendEmail`'e verir.
* `EmailSender`, `REQUIRES_NEW` transaction'da kaydı `SENT` yapıp `emails` tablosuna yazar ve `EmailMetrics` günceller. Hata durumunda exception yeniden fırlatılır.

### D. Retry ve DLT (`KafkaConfig`)
* `DefaultErrorHandler` + `FixedBackOff(1000ms, 2 retry)`: toplam 3 deneme, aralarında 1 sn.
* Tükenince `DeadLetterPublishingRecoverer` olayı `mail.dispatch.v1.DLT` topic'ine (1 partition) yazar. DLT'yi okuyan bir consumer yoktur; yeniden işleme manuel yapılmalıdır.
* Consumer exception fırlatınca dış transaction rollback olur, dolayısıyla `processed_kafka_events` kaydı da geri alınır ve retry olayı yeniden işleyebilir.
* Deserialization hataları `ErrorHandlingDeserializer` ile yakalanır.

### E. Bilinen Sınırlar
* Producer outbox kullanmaz: `sendMailDispatch` future'ındaki hata yalnızca loglanır, `publish` çağıranına exception yansımaz. Broker'a yazılamayan mail kaybolur.
* `eventId` her publish'te rastgele üretildiği için idempotency yalnızca aynı Kafka mesajının tekrar teslimini önler; domain tarafında iki kez `publish` çağrılırsa iki mail oluşur.

---

## 4. Mail İçeriği: Tek Yer

Kullanıcının mailde gördüğü her metin [`src/main/resources/templates/emails/`](../src/main/resources/templates/emails/) altındadır. Java kodunda konu, başlık, cümle, buton metni veya link yoktur.

| Ne değişecek | Nerede |
| :--- | :--- |
| Mailin başlığı, cümleleri, butonu, linki | İlgili şablon: `account/`, `announcements/`, `listings/`, `offers/`, `orders/`, `payments/`, `moderation/` |
| Konu satırı | `texts.properties`, `email.<EmailTemplate>.subject` |
| Aynı şablonu paylaşan maillerin metni (teklif, güvenlik uyarısı) | `texts.properties`, aynı `email.<EmailTemplate>` öneki |
| Ödeme makbuzu metni ve linki | `texts.properties`, `receipt.<PaymentTransactionType>.*` |
| Enum'ların Türkçe adı (işlem, ihlal, yaptırım nedeni, kısıtlanan işlem) | `texts.properties`, `label.*` |
| Ortak çerçeve, renkler, alt bilgi | `layout.html` |
| Birden çok mailde geçen bloklar (ödeme yöntemi, ürün listesi, teslimat yeri, ihlal) | `fragments.html` |

Mailler yalnızca Türkçedir (`EmailTexts.LOCALE`); isteğin `Accept-Language` başlığı konuyu veya metni değiştirmez. Tutar ve tarih biçimleri `EmailFormats` sınıfındadır. Kullanıcıdan gelen metin (adres, not, ilan başlığı) şablonda `th:text` ile basılır, yani HTML olarak yorumlanmaz.

Domain servisi yalnızca veri verir:
```java
emailEventPublisher.publish(EmailEvent.of(
        EmailTemplate.VERIFICATION_CODE, user,
        Map.of("code", code, "expiryMinutes", verificationConfig.getExpiryMinutes())));
```

Doğrulama kodu mailleri geçerlilik süresini `VerificationConfig.expiryMinutes` değerinden yazar. Komisyon duyurusunu (`EmailTemplate.COMMISSION_ANNOUNCEMENT`) yalnızca admin endpoint'i `CommissionAnnouncementService` üzerinden bir kez kuyruğa alır ve aynı konuyu almış kullanıcıları atlar. Satış bildirimi (`OrderEmailListener`) ilan fiyatı, kupon payı, komisyon ve net tutarı gösterir.

### Yeni E-Posta Ekleme
1. Şablonu `templates/emails/<grup>/<ad>.html` olarak ekle.
2. `EmailTemplate` enum'una sabiti ekle (gerekirse `EmailType` değeriyle).
3. `texts.properties` dosyasına `email.<SABIT>.subject` satırını yaz.
4. Domain servisinden `EmailEventPublisher.publish(EmailEvent.of(...))` çağır.

`EmailTemplatesRenderTest` her `EmailTemplate` sabitini render eder; eksik konu, eksik etiket veya hiçbir maile bağlı olmayan şablon dosyası testi düşürür.

---

## 5. Güvenilirlik ve İdempotency Matrisi

| Senaryo | Eski Davranış | Yeni Davranış |
| :--- | :--- | :--- |
| **Sunucu Yeniden Başlaması (Crash)** | Bellekteki mailler kaybolurdu. | Olay broker'a yazılmışsa Kafka'da saklanır, consumer kaldığı offset'ten devam eder. |
| **Aynı Olayın Tekrar Gelmesi** | Kullanıcıya mükerrer mail giderdi. | `processed_kafka_events` tablosu mükerrer ID'yi tespit edip atlar (`dedupeKey`). |
| **Domain Katmanı Bağımlılığı** | Domain servisleri HTML tag'leri içerirdi. | Domain sadece veri DTO'su üretir; şablon yönetimi tamamen `email` modülündedir. |
| **İşleme Hatası** | Retry JVM içindeydi. | 3 deneme, sonra `mail.dispatch.v1.DLT`. |
