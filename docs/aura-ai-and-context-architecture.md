# Aura asistanı

Aura, kullanıcının sorularını kendi siparişlerine, ilanlarına ve sitedeki ilanlara bakarak yanıtlayan yardımcıdır. Google Gemini kullanır. Modül özeti: [ai/README.md](../src/main/java/com/serhat/secondhand/ai/README.md). Şikayet incelemesi ayrı belgededir: [moderasyon](aura-trust-safety-and-complaint-moderation.md).

## 1. Bir soru nasıl yanıtlanır?

`POST /api/v1/ai/agents/query` → [`AgentQueryService.executeQuery`](../src/main/java/com/serhat/secondhand/ai/agent/query/AgentQueryService.java)

1. **Hak:** kullanıcının günlük soru hakkından bir tane düşülür (Free 2, Premium 8). Cevap üretilemezse geri verilir.
2. **Bilgi toplama:** aşağıdaki kaynaklar okunur.
3. **Arama:** soru bir ürün arayışıysa sitede arama yapılır.
4. **Cevap:** toplanan bilgiyle Gemini'ye sorulur. Cevap, kullanılan kaynaklar ve önerilen ilanlar birlikte döner.

## 2. Aura neyi görür?

| Kaynak | İçerik |
| :--- | :--- |
| `OrderAgentContextAdapter` | Kullanıcının son 5 siparişi: numara, durum, ödeme durumu, teslimat, tutar, ürünler |
| `ListingAgentContextAdapter` | Kullanıcının kendi 5 ilanı: fiyat, durum, görüntülenme, favori |
| `ListingFocusAgentContextAdapter` | O an açık olan ilan (`uiContext.listingId`): özellikler, fiyat, konum, açıklama |
| `NotificationAgentContextAdapter` | Okunmamış bildirim sayısı ve son 5 bildirim |
| `MemoryService` | Kullanıcı hakkında hatırlananlar |

Kaynaklar yalnızca giriş yapmış kullanıcının kendi verisini okur. Yeni bir kaynak eklerken şifre, adres ve ödeme bilgisi koymayın; yazdığınız her şey Gemini'ye gider.

## 3. İlan arama

[`AuraListingSearchOrchestrator`](../src/main/java/com/serhat/secondhand/ai/agent/search/AuraListingSearchOrchestrator.java):

1. "Merhaba", "teşekkürler" gibi mesajlarda arama adımı hiç çalışmaz.
2. Kullanıcı dakikada 12 aramayı geçtiyse arama atlanır, sohbet sürer.
3. Gemini mesajdan bir arama planı çıkarır:

| Plan | Ne zaman |
| :--- | :--- |
| `NONE` | Arama istenmiyor (açık ilan, kendi siparişi, platform sorusu) |
| `GLOBAL_TEXT` | Ürün ya da model adı arıyor |
| `CATEGORY_FILTER` | Kategori ile birlikte fiyat, şehir, yıl, km, RAM, oda sayısı gibi bir koşul var |

4. Plan normal ilan aramasıyla çalıştırılır; en çok 10 ilan gelir. Metin aramasında önce bütün kelimeler, sonra diğer yazılışlar (kısaltma vb.), en son bir kelimesi eksik sonuçlar denenir. Kategori aramasında sonuç yoksa başlık koşulu kaldırılır. Plan çıkarılamazsa kullanıcının cümlesiyle metin araması yapılır.

`aura.agent.search.enabled=false` arama adımını kapatır.

## 4. Bellek

[`MemoryService`](../src/main/java/com/serhat/secondhand/ai/memory/service/MemoryService.java) kullanıcının adını, konuşma tonu tercihini, ilgi alanlarını, bütçesini ve önceki konuşmaların özetini saklar.

- Bellek her 3 mesajda bir ya da "adım", "bütçem", "arıyorum" gibi bir kelime geçince güncellenir. Güncelleme arka planda çalışır, cevabı bekletmez.
- Bilgiyi Gemini çıkarır. Ad ve ilgi alanlarını bulamazsa metin kalıpları dener ("adım ...", "my name is ...").
- Kullanıcı belleğini görebilir, düzeltebilir ve silebilir (`/api/v1/ai/memories`).

## 5. Güvenlik ve sınırlar

- **Kullanıcının yazdığı metin talimat sayılmaz.** Mesajlar, bellek, ilan metinleri ve yorumlar `<untrusted_evidence>` etiketleri içinde ve kısaltılarak gönderilir (`PromptSanitizer`).
- Boş ya da güvenlik filtresine takılmış cevap `AI_EMPTY_RESPONSE` hatasıdır; gösterilmez, saklanmaz.
- Gemini 15 saniyede cevap vermezse soru bir kez daha denenir, sonra `AI_TIMEOUT` döner. Bellek ve arama planı yeniden denenmez.
- Bütün platformun günlük Gemini sınırı ve diğer kotalar: [hız sınırları](rate-limiting-and-throttling-architecture.md).
- Platform kuralları (komisyon, kargo, escrow) [`AuraProductKnowledge`](../src/main/java/com/serhat/secondhand/ai/config/AuraProductKnowledge.java) içinde Aura'ya öğretilir. Bu kurallar değişince orayı da güncelleyin.

## 6. Yorum özetleri

İlan ve satıcı sayfalarındaki kısa yorum özetini de Aura yazar ([`AiSummaryService`](../src/main/java/com/serhat/secondhand/ai/application/AiSummaryService.java)). Giriş gerekmez. Özet 3 gün saklanır ve 5 yeni yorumda bir yenilenir ([cache](multi-tier-redis-caching-and-invalidation.md)).
