# Ödeme akışı ve yeni provider ekleme

Bir ödemenin hangi kontrollerden geçtiğini, çift tahsilatın nasıl önlendiğini ve yeni bir ödeme provider'ının nasıl ekleneceğini anlatır. Modül özeti: [payment/README.md](../src/main/java/com/serhat/secondhand/payment/README.md).

## 1. Genel yapı

Bütün ödemeler [`PaymentProcessor.executeSinglePayment`](../src/main/java/com/serhat/secondhand/payment/application/PaymentProcessor.java) üzerinden geçer: checkout, ilan ücreti, vitrin, üyelik ve `PaymentController`.

Parayı asıl çeken sınıf [`PaymentProviderPort`](../src/main/java/com/serhat/secondhand/payment/port/out/PaymentProviderPort.java) arayüzünü uygular. İstekteki `providerName` hangisinin çalışacağını belirler. Bugün tek provider vardır: cüzdan ([`EWalletPaymentProviderAdapter`](../src/main/java/com/serhat/secondhand/ewallet/adapter/in/EWalletPaymentProviderAdapter.java), `EWALLET`).

Cüzdan ödemesi yalnızca ödeyenin bakiyesini düşer. Ürün ödemesinde satıcının parası [escrow](escrow-lifecycle-and-state-machine.md) serbest kalınca geçer.

**Platform ücretleri** (`PaymentTransactionType.isPlatformFee`: ilan ücreti, vitrin, üyelik, kargo) sistem hesabının cüzdanına hemen yazılır. İlan ücreti yalnızca araç ve emlakta alınır.

## 2. Bir ödemenin adımları

1. **Idempotency:** Aynı isteğin daha önce gelip gelmediğine Redis'te bakılır (bölüm 3).
2. **Ön kontrol** ([`PaymentPreCheckService`](../src/main/java/com/serhat/secondhand/payment/application/PaymentPreCheckService.java)): sözleşmeler kabul edilmiş mi, OTP doğru mu, tutar sıfırdan büyük mü, kullanıcı kendine mi ödüyor. OTP yoksa kod e-postayla gönderilir ve `PAYMENT_VERIFICATION_REQUIRED` döner.
3. **Provider:** `supports` → `canProcess` → `process`.
4. **Kayıt:** `payments` satırı yazılır (başarısız sonuç da kaydedilir). Ödeme başarılıysa aynı transaction'da `payment_outbox_events` satırı eklenir.
5. **Commit'ten sonra:** `payment.completed.v1` event'i gider; stok düşer, bildirim gönderilir.

Premium'un otomatik yenilemesi sözleşme ve OTP adımını atlar. Bunu yalnızca sunucunun koyduğu `systemInitiated` bayrağı sağlar; client'tan gelen hiçbir değer bu adımı atlatamaz.

## 3. Çift tahsilat nasıl önlenir?

Her ödemenin bir idempotency key'i vardır; çağıran vermezse üretilir. Redis'te `v4:payment:idempotency:{key}` altında istek özetiyle (kullanıcı, provider, tutar, ilan, kalem) saklanır.

| Durum | Cevap |
| :--- | :--- |
| Key ilk kez geliyor | Ödeme yapılır. |
| Aynı istek hâlâ işleniyor | 409 `IDEMPOTENCY_KEY_CONFLICT` |
| Aynı istek daha önce tamamlandı | İlk ödemenin kaydı döner, para yeniden çekilmez. |
| Aynı key, farklı istek | 409 `IDEMPOTENCY_KEY_CONFLICT` |

- İşlenen istek 1 saat, tamamlanan 24 saat Redis'te kalır. Sonrasında `payments` tablosu aynı kontrolü yapar.
- Redis kapalıysa ödeme alınmaz; bilerek yedek yol yoktur.
- **Ödeme karşılığında hak veren kod** (vitrin, Premium) önce `findCompletedPayment` ile bakmalıdır. Tekrarlanan istek de başarı döner; bakılmazsa aynı ödemeyle iki hak verilir.

**Transaction davranışı:** Çağıran zaten bir transaction içindeyse (checkout, vitrin, üyelik, ilan ücreti) Redis işareti o transaction'ın sonucunu bekler: commit'te tamamlandı olur, rollback'te silinir, sonuç bilinmiyorsa süresi dolana kadar kalır. Transaction yoksa eşzamanlı yazma çakışması 3 kez denenir (50 ms, 100 ms arayla), sonra `CONCURRENT_UPDATE` döner.

## 4. Ödemeden sonra

[`PaymentCompletedKafkaConsumer`](../src/main/java/com/serhat/secondhand/payment/application/PaymentCompletedKafkaConsumer.java) event'i bir kez işler ve uygun `PaymentCompletedHandler`'ı çalıştırır:

| Handler | Ne zaman | Ne yapar |
| :--- | :--- | :--- |
| `ListingCreationPaymentCompletedHandler` | İlan ücreti | İlanı yayına alır |
| `ItemPurchasePaymentCompletedHandler` | Ürün ödemesi | İlanı bulur ve loglar; ilanın durumunu değiştirmez |
| `DefaultPaymentCompletedHandler` | Diğerleri | Bir şey yapmaz |

Vitrin ve üyelik hakkı burada değil, kendi servislerinde verilir. Cüzdana para yükleme ve çekme Kafka'ya gitmez; `PaymentCompletedEventListener` commit'ten sonra bildirimi hazırlar.

## 5. Yeni provider ekleme

`PaymentProcessor`'a dokunmanız gerekmez; `@Component` olan her adapter listeye kendiliğinden girer. Örnek (projede yoktur):

```java
@Component
@RequiredArgsConstructor
public class IyzicoPaymentProviderAdapter implements PaymentProviderPort {

    @Override
    public boolean supports(String providerName) {
        return "IYZICO".equalsIgnoreCase(providerName);
    }

    @Override
    public boolean canProcess(User fromUser, User toUser, BigDecimal amount) {
        return amount != null && amount.signum() > 0;
    }

    @Override
    public PaymentResult process(User fromUser, User toUser, BigDecimal amount, UUID listingId, PaymentRequest request) {
        Long toUserId = toUser != null ? toUser.getId() : null;
        try {
            String transactionId = iyzicoClient.charge(request, amount);
            return PaymentResult.success(transactionId, amount, "IYZICO", listingId, fromUser.getId(), toUserId);
        } catch (Exception ex) {
            return PaymentResult.failure(ex.getMessage(), amount, "IYZICO", listingId, fromUser.getId(), toUserId);
        }
    }
}
```

Dikkat edilecekler:

1. `providerName` başka adapter'la çakışmamalı.
2. `process` hata fırlatmamalı, `PaymentResult.failure` dönmeli.
3. Idempotency, outbox ve cache işini adapter'a yazmayın; `PaymentProcessor` yapar.
4. Dış API çağrısı checkout transaction'ı açıkken çalışır. Yavaş bir provider veritabanı bağlantısını meşgul eder; ayrıca çekilen para, checkout geri alınırsa kendiliğinden iade edilmez. Gerçek bir kart provider'ı eklemeden önce bunun çözümünü tasarlayın.
5. Para platform cüzdanına yazılacaksa (ilan ücreti vb.) cüzdan adapter'ındaki `isPlatformFee` adımının karşılığını ekleyin.
6. Adapter için Mockito testi yazın.

## 6. Hata kodları

Tamamı [`PaymentErrorCodes`](../src/main/java/com/serhat/secondhand/payment/util/PaymentErrorCodes.java) içindedir.

| Kod | HTTP | Ne zaman |
| :--- | :--- | :--- |
| `PAYMENT_VERIFICATION_REQUIRED` | 428 | OTP gerekli |
| `INVALID_VERIFICATION_CODE` | 400 | OTP yanlış ya da süresi dolmuş |
| `PAYMENT_VERIFICATION_LOCKED` | 429 | Çok fazla yanlış OTP |
| `AGREEMENTS_NOT_ACCEPTED`, `REQUIRED_AGREEMENTS_NOT_ACCEPTED` | 400 | Sözleşme eksik |
| `INVALID_AMOUNT`, `SELF_PAYMENT` | 400 | Tutar ya da alıcı geçersiz |
| `PAYMENT_ERROR` | 400 | Provider ödemeyi alamadı (yetersiz bakiye dahil) |
| `IDEMPOTENCY_KEY_CONFLICT`, `CONCURRENT_UPDATE` | 409 | Bölüm 3 |

Bilinmeyen bir `providerName` kod taşımayan düz bir 400 döner.
