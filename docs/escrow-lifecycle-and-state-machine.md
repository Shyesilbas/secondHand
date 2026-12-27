# Escrow: para ne zaman, kime geçer?

Alıcının ödediği para satıcıya hemen gitmez. Teslimat tamamlanana kadar escrow'da bekler; iptal ve iadede alıcıya döner. Kod: [`EscrowService`](../src/main/java/com/serhat/secondhand/escrow/application/EscrowService.java), modül özeti: [escrow/README.md](../src/main/java/com/serhat/secondhand/escrow/README.md).

## 1. Durumlar

Her sipariş kalemi için `escrows` tablosunda bir satır vardır. Durum alanı `PaymentStatus` değerlerini kullanır.

| Durum | Para nerede | Hangi metot |
| :--- | :--- | :--- |
| `ESCROW` | Platformda bekliyor | `hold` (checkout'ta ödemeden sonra) |
| `COMPLETED` | Satıcının cüzdanına gidiyor (Kafka ile, birkaç saniye sonra) | `release` |
| `CANCELLED` | Alıcının cüzdanına döndü | `cancel` |
| `REFUNDED` | Alıcının cüzdanına döndü | `refund` (teslimattan sonraki iade) |

Son üç durumdan geri dönüş yoktur. Satıcıya geçen para escrow üzerinden geri alınamaz.

## 2. Para ne zaman serbest kalır?

| Teslimat | Alıcı onaylarsa | Kimse bir şey yapmazsa |
| :--- | :--- | :--- |
| Kargo | Hemen | Teslimden 72 saat sonra (`AUTO_COMPLETION_HOURS`) |
| Güvenli buluşma | Hemen | Kod doğrulandıktan 24 saat sonra (`MEETUP_AUTO_COMPLETION_HOURS`) |

İade hakkı teslimden sonra 48 saattir, yani para satıcıya geçmeden biter. Kargolanmayan ve tamamlanmayan siparişlerin iptali [sipariş belgesindedir](order-lifecycle-and-compensation-management.md). `release` hata verirse sipariş tamamlanmış sayılmaz, zamanlayıcı sonraki çalışmada yeniden dener.

## 3. Satıcının eline ne geçer?

```
satıcıya ödenen = amount + platform_subsidy - commission_amount - shipping_deduction
```

| Alan | Anlamı |
| :--- | :--- |
| `amount` | Alıcının bu kalem için ödediği tutar (kupon düşülmüş). İptal ve iadede geri verilen tutar da budur. |
| `platform_subsidy` | Kalemin kupon payı. Kupon maliyeti platformundur, satıcıdan kesilmez. |
| `commission_amount` | Satış komisyonu, `amount + platform_subsidy` üzerinden. |
| `shipping_deduction` | Ücretsiz kargoda satıcının üstlendiği ücretin bu kaleme düşen payı. |

- **Komisyon oranı** (`app.platform.commission.bands`): 1.000 TL altı %7, 1.000 TL ve üstü %6, 10.000 TL ve üstü %4. Araç ve emlak ilanları ilan ücreti ödediği için komisyon ödemez. `app.platform.commission.effective-from` tarihinden önceki siparişler de muaftır.
- **Tutarın kalemlere bölünmesi:** `OrderAmountAllocator` ödenen tutarı kalem fiyatlarıyla orantılı böler, kuruş farkını son kaleme yazar. Ödeme, escrow ve iade aynı hesabı kullanır.
- **Sistem hesabı:** Satıcı ödemesinden sonra sistem cüzdanına `komisyon + kargo kesintisi - kupon payı` yazılır. Sistem bakiyesi eksiye düşebilir; bu satıcının ödemesini bekletmez.
- **Kargo ücreti:** Alıcının ödediği ücret, yalnızca siparişin bütün kalemleri iptal edilirse bir kez geri verilir (`refundShippingFee`).

## 4. Satıcıya ödeme nasıl ulaşır?

1. `release` escrow satırlarını kilitler, `COMPLETED` yapar ve aynı transaction'da `escrow_outbox_events` tablosuna bir satır yazar.
2. `EscrowOutboxWorker` bu satırı `escrow.released.v1` topic'ine gönderir.
3. [`EscrowKafkaConsumer`](../src/main/java/com/serhat/secondhand/escrow/application/EscrowKafkaConsumer.java) mesajı daha önce işleyip işlemediğine bakar (`escrow:release:{escrowId}`), sonra satıcının cüzdanına parayı ekler. İki kayıt aynı transaction'dadır.

Outbox'ın nedeni: veritabanı kaydı başarılı olup Kafka gönderimi başarısız olursa satıcının parası kaybolurdu. Retry ve bekleme süreleri [Redis ve Kafka belgesindedir](redis-and-kafka-architecture.md).

İptal ve iadede Kafka kullanılmaz: para aynı transaction'da alıcının cüzdanına `REFUND` hareketi olarak yazılır. Hareket sipariş ve kalem kimliğini taşır.

## 5. Olası sorunlar

| Durum | Ne olur |
| :--- | :--- |
| Alıcı onay düğmesine iki kez basar | İkinci çağrı `ESCROW` durumunda satır bulamaz ve bir şey yapmaz. |
| Aynı kalem iki kez iptal ya da iade edilmek istenir | Sipariş tarafı `ORDER_ITEM_ALREADY_CANCELLED` / `ORDER_ITEM_ALREADY_REFUNDED` döner. İki istek aynı anda gelirse escrow satırı kilitlidir; ikincisi `ESCROW_STATUS_INVALID` alır, işlem geri alınır ve `REFUND_FAILED` görünür. |
| Kafka aynı mesajı iki kez iletir | `processed_kafka_events` kaydı ikincisini atlatır. Bu kayıtlar 3 gün saklanır; daha eski bir mesaj elle yeniden gönderilirse para ikinci kez yazılır. |
| Event eksik ya da satıcı bulunamıyor | `ESCROW_RELEASE_EVENT_INVALID` / `ESCROW_RELEASE_SELLER_NOT_FOUND`; iki tekrar denemeden sonra mesaj `escrow.released.v1.DLT` topic'ine düşer. |
| Outbox satırı 10 denemede gönderilemez | Satır `FAILED` olur ve kendiliğinden yeniden denenmez. Escrow `COMPLETED` görünür ama satıcı parasını almamıştır. Çözüm: [runbook](operations-runbook.md). |

Escrow satırı, sonradan ilan değişse de okunabilsin diye satış anındaki ilan başlığını ve numarasını saklar. `releasedAt` ve `refundedAt` tarihleri de buradadır; `refundedAt` iptalde yazılmaz.
