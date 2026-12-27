# Frontend

`secondhand-frontend/` uygulamasının ortak kurallarını anlatır: sayfalar, sunucu verisi, oturum yenileme ve tarayıcıda saklanan bilgiler. Modüllerin kendi README'leri `src/<modül>/README.md` altındadır; genel giriş: [frontend README](../secondhand-frontend/README.md).

React 19, Vite, React Router 7, TanStack React Query 5, Axios ve Tailwind CSS 3 kullanılır. Tasarım kuralları `restrained-ui-design-standard` skill'inde ve `src/common/theme/theme.js` dosyasındadır.

## 1. Sayfalar

Rotalar [`AppRoutes.jsx`](../secondhand-frontend/src/common/routes/AppRoutes.jsx) içindedir. Üç koruma vardır:

| Koruma | Kim girebilir | Diğerleri |
| :--- | :--- | :--- |
| `ProtectedRoute` | Giriş yapmış kullanıcı | Giriş penceresi açılır; kapatırsa ana sayfa |
| `PublicRoute` | Giriş yapmamış ziyaretçi | Geldiği sayfa ya da ana sayfa |
| `AdminRoute` | Admin oturumu olan | `/admin/login` |

- İlk açılışta yalnızca ana sayfa ve ekrandaki dilin sözlüğü iner; diğer sayfalar açılınca yüklenir. Boyut raporu: `ANALYZE=1 npm run build`.
- Yeni sayfa en üstten açılır, Geri tuşu kaldığı yere döner. Filtre ya da sekme değişince sayfa kaymaz (`ScrollManager`).

## 2. Sunucudan gelen veri

Sunucu verisi yalnızca React Query'dedir; `useState` ya da context'e kopyalanmaz.

- **Key'ler** tek dosyada üretilir: `src/common/constants/queryKeys.js` (admin için `ADMIN_QUERY_KEYS`). Elle yazılan key ESLint hatasıdır, çünkü yazım hatası sessizce hiçbir veriyi yenilemez.
- **Yenileme:** her konunun bir `all` key'i vardır; `QUERY_KEYS.listings.all` geçersiz kılınınca bütün ilan verisi yenilenir. Her mutasyon değiştirdiği veriyi `onSuccess` içinde yeniler.
- **Süre:** veri varsayılan olarak 5 dakika taze sayılır, hata bir kez yeniden denenir, pencereye dönünce yenilenmez (`App.jsx`). Hook'lar gerekirse değiştirir.
- **Liste filtreleri** URL'dedir; Geri tuşu, yenileme ve paylaşılan link aynı listeyi açar ([parametreler](../secondhand-frontend/src/listing/README.md)).

## 3. İstekler ve oturum

Bütün istekler `src/common/services/api/` altındaki ortak Axios client'ından geçer. Client cookie'leri gönderir ve CSRF token'ını (`X-XSRF-TOKEN`) ekler.

**Oturum yenileme:** access token 15 dakikada biter. Sunucu 401 dönünce client oturumu arka planda yeniler ve isteği tekrarlar:

1. Aynı anda birden çok istek 401 alırsa yalnızca biri yeniler, diğerleri bekler (`singleFlight`). Her biri ayrı yenileseydi refresh token iki kez kullanılmış olur ve oturum kapanırdı.
2. Yenileme başarılıysa bütün istekler tekrarlanır.
3. Başarısızsa kullanıcı bilgisi ve cache silinir; korumalı sayfadaysa giriş penceresi açılır.

Giriş ve kayıt gibi isteklerin 401 cevabı yenileme başlatmaz. Müşteri ve admin oturumları ayrı yenilenir. Kuralların backend tarafı: [oturum](auth-jwt-and-security-architecture.md). Hata mesajları: [hata yönetimi](error-handling-and-contract-architecture.md#7-frontend).

## 4. Tarayıcıda saklananlar

- Token'lar `localStorage`'da tutulmaz; `HttpOnly` cookie'dedir.
- Sayfa hızlı açılsın diye kullanıcı bilgisi `localStorage`'da durur. [`tokenStorage.js`](../secondhand-frontend/src/common/services/storage/tokenStorage.js) kaydetmeden önce adında `password`, `token`, `secret` ya da `key` geçen alanları siler, **diğer her şeyi saklar**. Kullanıcı cevabına hassas bir alan eklerken adını buna göre verin.
- Bütün storage key'leri `src/common/constants/storageKeys.js` içindedir; elle yazılan key ESLint hatasıdır.
- Kişiye ait veriler (örneğin yarım kalan ilan) key'inde kullanıcı id'si taşır; aynı tarayıcıdaki başka hesap görmez.

## 5. Canlı veri

Sohbet ve bildirimler WebSocket ile gelir. Bağlanma ve yeniden bağlanma `useStompConnection` içindedir; `useChatRoomSocket` ve `useNotificationWebSocket` onu kullanır. Mesaj göndermek REST isteğidir. Ayrıntı: [canlı sohbet](websocket-stomp-and-chat-architecture.md).

Okunmamış mesaj, bildirim ve e-posta sayıları `useBadgeCounts` ile tek istekte okunur.
