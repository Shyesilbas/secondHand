# Veri modeli

Ana tabloların birbirine nasıl bağlandığını gösterir. Kolon listesi değildir; şemanın aslı `src/main/resources/db/migration` altındaki migration'lardır ([kılavuz](database-migration-and-seeding-guide.md)).

`users`, `orders`, `order_items`, `addresses`, `escrows` ve `ewallet` tablolarının id'si `BIGINT`; `listings`, `coupons` ve katalog tablolarınınki `UUID`'dir.

## 1. Para ve sipariş

```mermaid
erDiagram
    users ||--o{ orders : "user_id (alici)"
    users ||--o{ addresses : "user_id"
    addresses ||--o{ orders : "shipping/billing_address_id"
    orders ||--|{ order_items : "order_id"
    listings ||--o{ order_items : "listing_id"
    users ||--o{ order_items : "seller_id"
    order_items ||--o| order_item_cancels : "order_item_id"
    order_items ||--o| order_item_refunds : "order_item_id"
    orders ||--o| shippings : "order_id (UNIQUE)"
    order_items ||--|| escrows : "order_item_id (UNIQUE)"
    orders ||--o{ escrows : "order_id"
    users ||--o{ escrows : "buyer_id / seller_id"
    orders ||--o{ payment : "order_id"
    order_items ||--o{ payment : "order_item_id"
    users ||--o{ payment : "user_id"
    users ||--|| ewallet : "user_id (UNIQUE)"
    coupons ||--o{ coupon_redemptions : "coupon_id"
    orders ||--o{ coupon_redemptions : "order_id"
    users ||--o{ coupon_redemptions : "user_id"
```

Para kolonları:

| Kolon | Anlamı |
| :--- | :--- |
| `escrows.amount` | Alıcının bu ürün için ödediği, kupon düşülmüş tutar |
| `escrows.platform_subsidy` | Kuponun platform tarafından karşılanan kısmı |
| `escrows.commission_amount`, `commission_rate` | Sipariş anında sabitlenen satış komisyonu |
| `escrows.shipping_deduction` | Ücretsiz kargoda satıcıdan kesilen kargo bedeli |
| `orders.seller_shipping_charge` | Aynı bedelin sipariş anındaki toplamı |
| `orders.shipping_fee`, `shipping_fee_refunded` | Alıcının ödediği ve iade edilen kargo |
| `order_items.coupon_discount` | Ürünün kupon payı |
| `coupon_redemptions.discount_amount` | Siparişin toplam kupon indirimi |

- Her sipariş kaleminin tek escrow kaydı vardır ([neden](adr/0003-item-level-escrow.md)). Satıcıya ne ödendiği: [escrow](escrow-lifecycle-and-state-machine.md).
- Para hareketleri `payment`, bakiye `ewallet` tablosundadır. Platformun gelirleri sistem kullanıcısının (`system@secondhand.internal`) cüzdanına gider.

**Outbox tabloları:** `payment_outbox_events`, `order_outbox_events`, `escrow_outbox_events` ve `processed_kafka_events` başka tabloya foreign key ile bağlı değildir; ilgili kaydı `aggregate_type` ve `aggregate_id` ile gösterirler. İşleyiş: [Redis ve Kafka](redis-and-kafka-architecture.md).

## 2. Kullanıcı, ilan ve etkileşim

```mermaid
erDiagram
    users ||--o{ listings : "seller_id"
    users ||--o{ tokens : "user_id"
    users ||--o{ verification_codes : "user_id"
    users ||--o{ carts : "user_id"
    listings ||--o{ carts : "listing_id"
    listings ||--|| inventory : "listing_id"
    listings ||--o{ listing_views : "listing_id"
    users ||--o{ listing_views : "viewer_id"
    users ||--o{ favorites : "user_id"
    listings ||--o{ favorites : "listing_id"
    users ||--o{ favorite_lists : "user_id"
    favorite_lists ||--o{ favorite_list_items : "favorite_list_id"
    listings ||--o{ favorite_list_items : "listing_id"
    favorite_lists ||--o{ favorite_list_likes : "favorite_list_id"
    users ||--o{ favorite_list_likes : "user_id"
    listings ||--o{ offers : "listing_id"
    users ||--o{ offers : "buyer_id / seller_id"
    users ||--o{ seller_follows : "follower_id / seller_id"
    chat_rooms ||--o{ messages : "chat_room_id"
    users ||--o{ messages : "sender_id"
    users ||--o{ notifications : "user_id"
    users ||--o{ notification_events : "user_id"
    users ||--o{ emails : "user_id"
```

**Karıştırmayın:** kullanıcılar arası sohbet `messages` tablosundadır. `chat_messages` Aura ile yapılan konuşmalardır; içindeki `chat_room_id` ve `sender_id` eskiden kalmadır, kullanılmaz.

## 3. Kategori tabloları

Her kategori tablosu `listings` ile aynı id'yi kullanır ve kendi katalog tablolarına bağlanır. Kurallar: [kategoriler ve katalog](catalog-and-category-polymorphism.md).

```mermaid
erDiagram
    listings ||--o| vehicle_listings : "id"
    listings ||--o| electronic_listings : "id"
    listings ||--o| real_estate_listings : "id"
    listings ||--o| clothing_listings : "id"
    listings ||--o| books_listings : "id"
    listings ||--o| sports_listings : "id"

    car_brands ||--o{ vehicle_models : "car_brand_id"
    vehicle_models ||--o{ vehicle_generations : "vehicle_model_id"
    vehicle_generations ||--o{ vehicle_versions : "vehicle_generation_id"
    vehicle_generations ||--o{ vehicle_trims : "vehicle_generation_id"
    vehicle_types ||--o{ vehicle_listings : "vehicle_type_id"
    vehicle_models ||--o{ vehicle_listings : "vehicle_model_id"
    vehicle_generations ||--o{ vehicle_listings : "vehicle_generation_id"
    vehicle_versions ||--o{ vehicle_listings : "vehicle_version_id"
    vehicle_trims ||--o{ vehicle_listings : "vehicle_trim_id"

    electronic_types ||--o{ electronic_listings : "electronic_type_id"
    electronic_brands ||--o{ electronic_models : "electronic_brand_id"
    electronic_models ||--o{ electronic_listings : "electronic_model_id"

    real_estate_types ||--o{ real_estate_listings : "real_estate_type_id"
    real_estate_ad_types ||--o{ real_estate_listings : "ad_type_id"
    heating_types ||--o{ real_estate_listings : "heating_type_id"
    listing_owner_types ||--o{ real_estate_listings : "owner_type_id"

    clothing_types ||--o{ clothing_listings : "clothing_type_id"
    clothing_brands ||--o{ clothing_listings : "clothing_brand_id"

    book_genres ||--o{ books_listings : "book_genre_id"
    book_types ||--o{ books_listings : "book_type_id"
    book_languages ||--o{ books_listings : "book_language_id"
    book_formats ||--o{ books_listings : "book_format_id"
    book_conditions ||--o{ books_listings : "book_condition_id"

    sport_disciplines ||--o{ sports_listings : "sport_discipline_id"
    sport_equipment_types ||--o{ sports_listings : "sport_equipment_type_id"
    sport_conditions ||--o{ sports_listings : "sport_condition_id"
```

Diyagramda olmayan katalog tabloları: `book_works`, `book_editions`, `book_authors`, `book_publishers`, `book_work_authors`, `vehicle_version_trims`, `vehicle_model_body_types`, `electronic_model_variants`, `listing_attribute_definitions`, `listing_attribute_options`.

## 4. Diyagramda olmayan diğer tablolar

| Konu | Tablolar |
| :--- | :--- |
| Admin ve destek | `admins`, `admin_tokens`, `admin_tasks`, `support_requests`, `support_request_items`, `audit_logs` |
| Moderasyon | `complaints`, `user_sanctions`, `user_blocks` |
| Kampanya ve kupon | `campaigns`, `campaign_eligible_listings`, `campaign_eligible_types`, `coupon_eligible_users`, `coupon_eligible_types` |
| İlan | `showcases`, `price_history`, `reviews` |
| Sözleşmeler | `agreements`, `agreement_requirements`, `agreement_update_events`, `user_agreements` |
| Forum | `forum_thread`, `forum_comment`, `forum_thread_reaction`, `forum_comment_reaction` |
| Sohbet ve bildirim | `chat_room_participants`, `chat_room_hides`, `notification_event_reads` |
| Aura belleği | `user_memories`, `user_memory_interests` |

Ayrıntı ilgili modülün README'sinde ve migration dosyalarındadır.
