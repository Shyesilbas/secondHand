# E-posta

**Gerçek e-posta gönderilmez; SMTP yoktur.** Mailler kullanıcının uygulama içindeki gelen kutusuna (`/inbox`, `emails` tablosu) yazılır. Bu belge mailin oraya nasıl ulaştığını ve metinlerin nereden değiştirildiğini anlatır. Modül özeti: [email/README.md](../src/main/java/com/serhat/secondhand/email/README.md).

## 1. Mail nasıl oluşur?

1. Bir servis `EmailEventPublisher.publish` çağırır ve yalnızca veriyi verir (şablon adı, alıcı, değerler).
2. Mesaj `mail.dispatch.v1` Kafka topic'ine yazılır.
3. [`EmailKafkaConsumer`](../src/main/java/com/serhat/secondhand/email/application/kafka/EmailKafkaConsumer.java) şablonu doldurur ve `emails` tablosuna kaydeder.

Aynı alıcının mailleri sırayla işlenir. 30 günden eski mailler her gece 02:00'de silinir (`app.email.history.*`).

```java
emailEventPublisher.publish(EmailEvent.of(
        EmailTemplate.VERIFICATION_CODE, user,
        Map.of("code", code, "expiryMinutes", verificationConfig.getExpiryMinutes())));
```

## 2. Metin nereden değişir?

Bütün metinler [`src/main/resources/templates/emails/`](../src/main/resources/templates/emails/) altındadır. Java kodunda konu, cümle ya da link yoktur.

| Değişecek şey | Yer |
| :--- | :--- |
| Mailin başlığı, cümleleri, düğmesi | Kendi şablonu: `account/`, `announcements/`, `listings/`, `offers/`, `orders/`, `payments/`, `moderation/` |
| Konu satırı | `texts.properties`, `email.<EmailTemplate>.subject` |
| Aynı şablonu paylaşan maillerin metni | `texts.properties`, `email.<EmailTemplate>.*` |
| Ödeme makbuzu | `texts.properties`, `receipt.<PaymentTransactionType>.*` |
| İhlal, kısıtlama gibi adlar | `texts.properties`, `label.*` |
| Çerçeve, renk, alt bilgi | `layout.html` |
| Birden çok mailde geçen bloklar | `fragments.html` |

Mailler yalnızca Türkçedir. Kullanıcıdan gelen metin şablonda `th:text` ile basılır; HTML olarak çalışmaz.

## 3. Yeni mail ekleme

1. Şablonu `templates/emails/<grup>/<ad>.html` olarak ekleyin.
2. `EmailTemplate` enum'una sabitini ekleyin.
3. `texts.properties` dosyasına konusunu yazın.
4. Servisten `publish` çağırın.

`EmailTemplatesRenderTest` bütün şablonları doldurur; eksik konu ya da kullanılmayan şablon testi düşürür.

## 4. Hata olursa

- **Şablon ya da kayıt hatası:** iki kez daha denenir, sonra mesaj `mail.dispatch.v1.DLT` topic'ine düşer ve elle bakılır. Yarım mail kaydedilmez.
- **Aynı mesaj iki kez gelirse** ikincisi atlanır. Kod `publish`'i iki kez çağırırsa iki mail oluşur.
- **Kafka kapalıysa mail kaybolur** ve yalnızca loglanır; bu yol outbox kullanmaz.
- `EmailTemplate` sabitinin ya da mesaj alanlarının adı değişirse kuyrukta bekleyen eski mesajlar işlenemez. Böyle bir sürümü kuyruk boşken yayınlayın.

## 5. Endpoint'ler

Hepsi `/api/v1/emails` altındadır: `GET /my-emails` · `GET /unread-count` · `PATCH /{id}/read` · `PATCH /read-all` · `DELETE /{email-id}` · `DELETE /`.
