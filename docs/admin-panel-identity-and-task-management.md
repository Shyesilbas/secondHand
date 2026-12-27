# Admin paneli

Admin hesaplarını, işlerin adminlere nasıl dağıtıldığını ve yardım taleplerini anlatır. Modül özetleri: [admin/README.md](../src/main/java/com/serhat/secondhand/admin/README.md) · [frontend admin](../secondhand-frontend/src/admin/README.md) · [support](../src/main/java/com/serhat/secondhand/support/README.md).

## 1. Admin hesabı ayrıdır

Adminler `users` tablosunda değil, `admins` tablosundadır ve kendi girişleri vardır (`/admin/login`). Aynı tarayıcıda hem müşteri hem admin olarak oturum açılabilir. `/api/v1/admin/**` müşteri token'ını, müşteri API'leri de admin token'ını kabul etmez.

| Cookie | Gittiği yol |
| :--- | :--- |
| `sh_admin_at` | `/api/v1/admin` |
| `sh_admin_rt` | `/api/v1/admin/auth` |

- Yenileme, çalınmış token ve anında iptal kuralları [müşteri oturumuyla](auth-jwt-and-security-architecture.md) aynıdır (Redis: `auth:admin-access-revoked:{adminId}`).
- **İlk admin:** `admins` tablosu boşsa uygulama açılırken `app.admin.bootstrap.*` ayarlarından oluşturulur. Prod'da varsayılan yoktur; `ADMIN_BOOTSTRAP_EMAIL` ve `ADMIN_BOOTSTRAP_PASSWORD` verilmezse hesap açılmaz ve uyarı loglanır.
- **Yeni admin:** mevcut bir admin gerekçe yazarak ekler (`POST /api/v1/admin/accounts`). Kayıt formu yoktur.
- Admin kendi hesabının durumunu değiştiremez (`ADMIN_SELF_ACTION_FORBIDDEN`). Askıya alınan adminin oturumları hemen kapanır.

## 2. Görevler

Şikayet, itiraz ve yardım talebi geldiğinde görev kendiliğinden açılır; admin elle de görev açabilir.

```mermaid
stateDiagram-v2
    [*] --> OPEN: yeni iş
    OPEN --> IN_PROGRESS: admin üstlendi
    IN_PROGRESS --> CLOSED: karar verildi
    OPEN --> EXPIRED_TO_AI: şikayet ya da itirazda süre doldu, Aura devraldı
```

| Görev | Süre | Süre dolunca |
| :--- | :--- | :--- |
| `APPEAL_REVIEW`, `COMPLAINT_REVIEW` | 2 saat | Aura karar verir |
| `SUPPORT_REQUEST` | 24 saat (`app.admin.assignment.support-response-window`) | Görev `URGENT` olur; üstlenilmemişse başka admine gider |
| `SANCTION_APPROVAL` | 4 saat (`app.admin.sanction.approval-window`) | Kendiliğinden bir şey olmaz; bir admin karar verene kadar bekler (bölüm 4) |

**Kime gider?** Yeni görev, durumu "Müsait" olan ve üzerinde en az iş bulunan admine verilir. Bir admine en fazla 5 açık iş gider (`max-active-tasks-per-admin`). Uygun kimse yoksa havuzda bekler; havuz dakikada bir yeniden dağıtılır.

| Adminin durumu | Sonuç |
| :--- | :--- |
| `AVAILABLE` (Müsait) | Yeni iş alır |
| `ON_TASK` (Görevde) | Elindekiler kalır, yeni iş gelmez |
| `AWAY` (Uzakta, varsayılan), çıkış ya da askıya alma | Üstlenmediği işler başkasına gider |

**Kurallar:**

- Görevin atanması üstlenmek değildir; admin üstlenene kadar süre işler.
- Başkasına atanmış görev üstlenilemez (`ADMIN_TASK_ASSIGNED_TO_OTHER`). Gerekçeyle başka admine taşınabilir.
- Şikayet, itiraz ve yardım görevleri elle kapatılamaz (`ADMIN_TASK_REQUIRES_DOMAIN_ACTION`); ilgili kayıt sonuçlanınca kapanır. Kararı yalnızca görevi üstlenen admin verir.
- Listede önce acil, sonra süresi en yakın olan görünür; kapananlar en sondadır.
- Aynı görevi iki admin aynı anda alamaz; güncellemeler koşulludur.

Admin kararı da Aura'nın kararı gibi iki tarafa bildirilir. Her adminin açık işi, kapattığı iş sayısı ve ortalama çözüm süresi profilinde, son 6 ay `GET /api/v1/admin/accounts/{id}/monthly-stats` cevabında görünür.

## 3. Yardım talepleri

1. Kullanıcı sipariş detayında ya da ödeme makbuzunda "Yardım iste"ye basar. Birden çok ürün varsa hangisi olduğunu seçer; satıcı yalnızca kendi sattığını seçebilir.
2. Talep `SUP-YYYY-NNNN` numarası alır ve görev olarak bir admine gider.
3. Admin yanıtlar, talep kapanır, kullanıcıya bildirim gider.

Aynı kayıt için tek açık talep olabilir (`SUPPORT_REQUEST_ALREADY_OPEN`). İki admin aynı anda yanıtlarsa yalnızca ilki kaydedilir (`SUPPORT_REQUEST_ALREADY_RESOLVED`).

## 4. Kullanıcı kısıtlama

Admin bir kullanıcının sohbet, ilan, teklif ya da satın alma yetkisini belirli bir tarihe kadar kapatabilir veya hesabı tamamen kapatabilir. Her kısıtlama kendi numarası (`SNC-YYYY-NNNN`), gerekçesi ve kullanıcıya giden mesajıyla saklanır. Uygulanınca, değişince ve kalkınca kullanıcıya e-posta ve bildirim gider.

- **Hesap kapatma ikinci bir admin ister.** İlk admin talep eder, başka bir admin onaylar; talep eden onaylayamaz. Onaylanınca ilanlar kapanır, oturumlar sonlanır ve kargolanmamış satışlar iptal edilir. Karar verilmeden kısıtlamanın bitiş tarihi geçerse sistem reddeder.
- **Öneri:** ekran, gerekçeye ve son 180 gündeki kısıtlamalara göre kapsam ve süre önerir (tekrarında iki kat süre, sonra en az 30 gün, sonra hesap kapatma). Admin daha hafifini seçebilir; bu kayda işlenir.

Kısıtlamanın sistemde nasıl uygulandığı [moderasyon belgesindedir](aura-trust-safety-and-complaint-moderation.md).

## 5. Ekranlar

Kayıtlar birbirine bağlıdır: şikayetten kullanıcıya, oradan siparişine arama yapmadan geçilir. Her adımda önceki admin işlemleri görünür.

| Ekran | Ne yapılır |
| :--- | :--- |
| Görevler (giriş sayfası) | Bana atananlar, havuz, tüm görevler |
| Kullanıcılar | Detay, kısıtlama geçmişi, oturumları kapatma |
| Kısıtlamalar | Onay bekleyenler, arama, bitiş değiştirme, kaldırma |
| İlanlar | Gerekçeyle yayından kaldırma; yalnızca `ACTIVE` ilan (`ADMIN_LISTING_NOT_ACTIVE`) |
| Şikayet ve itirazlar | Dosya görünümü, karar |
| Siparişler | Kalemler, escrow, ödemeler; salt okunur |
| Yardım talepleri | Yanıtlama |
| Duyurular | Bütün kullanıcılara bildirim |
| Outbox ve audit log | Gönderilemeyen event'leri yeniden deneme, işlem kaydı arama |

Menüdeki sayılar (`GET /api/v1/admin/nav-counts`) 15 saniye saklanır; açık listeler 30 saniyede bir yenilenir.

## 6. Veritabanı

| Migration | Ne ekledi |
| :--- | :--- |
| V66 | `admins`, `admin_tokens`, `admin_tasks` |
| V68 | Çalışma durumu, atama, `support_requests` |
| V69 | `user_sanctions` |
| V70 | İkinci admin onayı, kısıtlama önerisi |
| V71 | Kayıt başına tek açık görev ve tek açık talep |
