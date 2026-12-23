# Admin Paneli, İzole Yönetici Kimliği ve Görev Yönetimi Mimarisi

Bu doküman, `secondHand` platformu için tasarlanan ve uygulanan **Admin Paneli**, **müşteri hesaplarından tamamen ayrıştırılmış Yönetici (Admin) Kimliği**, **2 saatlik insan-öncelikli itiraz SLA'sı** ve **yönetici görev / aylık performans takibi** mimarisini kapsar.

> [!NOTE]
> **İlgili Modül Hub'ları:**
> - **Backend Admin Modülü:** [`src/main/java/com/serhat/secondhand/admin/README.md`](../src/main/java/com/serhat/secondhand/admin/README.md)
> - **Frontend Admin Modülü:** [`secondhand-frontend/src/admin/README.md`](../secondhand-frontend/src/admin/README.md)
> - **Genel Auth ve Güvenlik:** [`auth-jwt-and-security-architecture.md`](auth-jwt-and-security-architecture.md)
> - **Şikayet ve İtiraz Moderasyonu:** [`aura-trust-safety-and-complaint-moderation.md`](aura-trust-safety-and-complaint-moderation.md)

---

## 1. Mimari Amaç ve Kimlik İzolasyonu

Platform yöneticileri, müşteri (`users`) tablosundan ve müşteri oturumundan tamamen izole edilmiştir. Bunun temel nedenleri:

1. **Ayrık Veri Modeli:** Yöneticilerin `adminNo` (`ADM-YYYY-NNNN`), `department`, `title`, `createdByAdminId` ve görev performans metrikleri gibi müşteri alanında karşılığı olmayan öznitelikleri vardır.
2. **Aynı Tarayıcıda Çakışmasız Çift Oturum:** Bir operatör hem mağazada müşteri hesabı ile gezinip hem de `/admin` altında yönetici oturumu açabilmelidir.
3. **Sıfır Kırıcı Geçiş:** Mevcut `users.role` kolonu veritabanında silinmez; ancak `/api/v1/admin/**` uç noktaları artık yalnızca `admins` tablosundan üretilmiş `AdminAccount` principal'ını kabul eder.

### Veritabanı Şeması (`V66__admin_accounts_and_tasks.sql`)

| Nesne | Amaç |
| :--- | :--- |
| `admin_no_seq` | Deterministik `ADM-YYYY-NNNN` yönetici numarası üretir. |
| `admin_task_no_seq` | Deterministik `TSK-YYYY-NNNN` görev numarası üretir. |
| `admins` | İzole yönetici hesapları (`admin_no`, `email`, `password_hash`, `full_name`, `department`, `title`, `status`, `last_login_at`). |
| `admin_tokens` | SHA-256 hash'li admin refresh token'ları ve replay saldırısı tespiti için `family_id`. |
| `admin_tasks` | Yönetici görev kuyruğu (`task_no`, `task_type`, `status`, `priority`, `reference_type`, `reference_id`, `assigned_admin_id`, `assigned_at`, `claimed_at`, `due_at`, `closed_at`, `resolution_note`). |

`V68__admin_availability_assignment_and_support_requests.sql` ekler: `admins.availability`, `availability_changed_at`, `last_assigned_at`; `admin_tasks.assigned_at`; `support_request_no_seq`, `support_requests` ve `support_request_items` tabloları.

`V69__user_sanctions.sql` her kısıtlamayı kendi kaydı yapar: `user_sanctions` tablosu (`SNC-YYYY-NNNN`, kapsam bayrakları, `source`, `reason_category`, kullanıcıya giden `user_message`, iç not `internal_note`, bağlı `complaint_id` / `support_request_id` / `order_number`, `status`, bitiş ve kaldırma alanları), mevcut kısıtlamaların `LEGACY` kayıtlarla backfill'i ve `support_requests.sanction_id` (kısıtlamaya itiraz).

`V70__sanction_policy_and_second_approval.sql` ekler: `user_sanctions.suspend_listings`, `policy_level`, `policy_followed`, ikinci admin kararı için `decided_by_admin_id` / `decided_by_label` / `decided_at` / `decision_note`; `admin_tasks.excluded_admin_id` (dört göz görevlerinde talep sahibi bu görevi alamaz).

`V71__unique_open_tasks_and_support_requests.sql` açık görev ve açık yardım talebi tekilliğini partial unique index'lerle garanti eder (önce eski çift kayıtları kapatır).

---

## 2. İzole Oturum, Çerez ve JWT Akışı

```mermaid
sequenceDiagram
    participant Browser as Tarayıcı (/admin/login)
    participant Filter as AuthenticationFilter
    participant Auth as AdminAuthController / Service
    participant DB as PostgreSQL (admins / admin_tokens)
    participant Redis as Redis (auth:admin-access-revoked)

    Browser->>Auth: POST /api/v1/admin/auth/login (email veya adminNo + şifre)
    Auth->>DB: AdminAccount doğrula + AdminToken (familyId) kaydet
    Auth-->>Browser: Set-Cookie sh_admin_at (Path=/api/v1/admin) + sh_admin_rt (Path=/api/v1/admin/auth)

    Browser->>Filter: GET /api/v1/admin/tasks (Cookie: sh_admin_at)
    Filter->>Filter: JWT doğrula + principalType == "ADMIN" kontrolü
    Filter->>Redis: isAdminRevoked(adminId, iat) kontrolü
    Filter-->>Browser: SecurityContext(AdminAccount, ROLE_ADMIN)
```

- **Çerez Kapsamı (`CookieUtils`):**
  - `sh_admin_at`: `HttpOnly`, `SameSite`, yalnızca `/api/v1/admin` yoluna gönderilir.
  - `sh_admin_rt`: `HttpOnly`, `SameSite`, yalnızca `/api/v1/admin/auth` yoluna gönderilir.
- **Principal Sınırı (`AuthenticationFilter` + `JwtUtils`):**
  - Admin JWT'leri `principalType = "ADMIN"` claim'i taşır.
  - `/api/v1/admin/**` istekleri yalnızca `sh_admin_at` ve `principalType == "ADMIN"` kabul eder; müşteri token'ı reddedilir.
  - Müşteri API'leri admin token'ını kabul etmez.
- **Replay Koruması ve Anlık İptal (`AdminAuthService` + `AccessRevocationService`):**
  - Yenilenmiş veya iptal edilmiş bir `sh_admin_rt` tekrar kullanıldığında ilgili `family_id` altındaki tüm refresh token'lar iptal edilir ve Redis `auth:admin-access-revoked:{adminId}` anahtarı güncellenerek aktif access token'lar anında geçersiz kılınır.
  - Bir yönetici `SUSPENDED` durumuna alındığında tüm token'ları ve aktif oturumları anında sonlandırılır.

---

## 3. İlk Kurulum (Bootstrap) ve Yönetici Yönetimi

- **Otomatik İlk Yönetici (`AdminBootstrapRunner`):** Uygulama `ApplicationReadyEvent` aşamasında `admins` tablosunu kontrol eder; tablo boşsa `app.admin.bootstrap.*` ayarlarıyla ilk `ADM-YYYY-0001` hesabını oluşturur. `prod` profilinde varsayılan e-posta ve parola yoktur: `ADMIN_BOOTSTRAP_EMAIL` ve `ADMIN_BOOTSTRAP_PASSWORD` verilmezse uyarı loglanır ve hesap açılmaz. Herkese açık admin kayıt (register) ucu yoktur.
- **Yeni Yönetici Ekleme (`AdminAccountController`):** Mevcut aktif yöneticiler `POST /api/v1/admin/accounts` üzerinden yeni yönetici oluşturabilir. İşlem zorunlu gerekçe (`reason`) ister ve `AuditEventType.ADMIN_ACTION` kaydı yazar.
- **Kendini Askıya Alma Koruması:** Bir yönetici kendi hesabının durumunu değiştiremez (`ADMIN_SELF_ACTION_FORBIDDEN`).

---

## 4. Görev Kuyruğu, Otomatik Atama ve SLA

```mermaid
stateDiagram-v2
    [*] --> OPEN : Şikayet, itiraz, yardım talebi veya manuel görev
    OPEN --> OPEN : Müsait admine atanır (routing, SLA işlemeye devam eder)
    OPEN --> IN_PROGRESS : Atanan admin üstlenir (POST /claim)
    IN_PROGRESS --> CLOSED : Kaydın kararı (şikayet / itiraz / yardım yanıtı) veya manuel görevde POST /close
    OPEN --> EXPIRED_TO_AI : Şikayet / itiraz SLA'sı doldu (Aura AI devraldı)
```

- **Görev kaynakları (`AdminTaskEventListener`):** şikayet incelemeye açılınca `COMPLAINT_REVIEW`, itiraz gelince `APPEAL_REVIEW` (`dueAt = submittedAt + 2h`), kullanıcı yardım talebi gönderince `SUPPORT_REQUEST` (`dueAt = createdAt + app.admin.assignment.support-response-window`, varsayılan 24 saat) görevi açılır. Manuel görevler `POST /api/v1/admin/tasks` ile açılır.
- **Çalışma durumu (`V68__admin_availability_assignment_and_support_requests.sql`):** her admin `AdminAvailability` olarak `AVAILABLE` (Müsait), `ON_TASK` (Görevde) veya `AWAY` (Uzakta, varsayılan) seçer (`PUT /api/v1/admin/accounts/me/availability`).
  - `AVAILABLE`: yeni görev alır; seçildiği anda atanmamış havuz dağıtılır.
  - `ON_TASK`: üzerindeki işler kalır, yeni atama yapılmaz.
  - `AWAY`, çıkış ve askıya alma: üstlenilmemiş görevler havuza döner ve diğer müsait adminlere dağıtılır.
- **Otomatik atama (`AdminTaskAssignmentService`):** yeni görev, `OPEN` + `IN_PROGRESS` yükü en düşük ve `app.admin.assignment.max-active-tasks-per-admin` (varsayılan 5) sınırının altındaki `AVAILABLE` admine gider; eşitlikte en uzun süredir görev almamış admin (`last_assigned_at`) seçilir. Havuz önce önceliğe, sonra yaşa göre dağıtılır ve `app.admin.assignment.pool-sweep-interval` ile periyodik olarak yeniden taranır. Atama, üstlenme ve havuza bırakma koşullu UPDATE'lerdir (`assignIfUnassigned`, `claimIfOpen`, `releaseUnclaimed`); aynı görev iki admine düşmez.
- **Atama üstlenme değildir:** atanan görev `OPEN` kalır ve SLA işlemeye devam eder. Başka admine atanmış görev üstlenilemez (`ADMIN_TASK_ASSIGNED_TO_OTHER`); `POST /{id}/assign` gerekçeyle başka admine taşır veya havuza bırakır ve audit kaydı yazar.
- **İş kuyruğu sıralaması (`AdminTaskService.WORK_QUEUE_ORDER`):** listede önce kapanmamış görevler, onların içinde `URGENT > HIGH > NORMAL`, sonra en yakın `dueAt` gelir; kapanmış görevler en son kapanan önde olacak şekilde sona dizilir.
- **Yardım talebi SLA'sı:** `AdminSupportService.escalateOverdue` her `app.admin.assignment.support-escalation-interval` (varsayılan `PT5M`, ShedLock `adminSupportSlaEscalation`) çalışır; süresi dolmuş kapanmamış `SUPPORT_REQUEST` görevini bir kez `URGENT` yapar (audit `ADMIN_TASK_SLA_ESCALATED`), hâlâ `OPEN` olan atanmış görevi havuza bırakıp yeniden dağıtır.
- **Onay bekleyen bloğun süresi dolarsa:** karar verilmeden bitiş tarihi geçen `PENDING_APPROVAL` blok `AdminSanctionService.rejectStalePending` (ShedLock `adminStalePendingSanctions`) ile sistem tarafından reddedilir, onay görevi kapanır ve `USER_SANCTION_EXPIRED_PENDING:` audit kaydı yazılır.
- **Kayda bağlı görevler kayıttan kapanır:** şikayet, itiraz ve yardım talebi görevleri genel kapatmayı reddeder (`ADMIN_TASK_REQUIRES_DOMAIN_ACTION`). `apply-next-step`, `decideAppeal` ve yardım talebi yanıtı (`AdminSupportService.resolve`) görevi kapatır. Görev başka bir adminin `IN_PROGRESS` görevi ise kararı yalnızca o admin verebilir.
- **İnsan-öncelikli 2 saatlik SLA:** şikayet ve itirazlar Redis `ComplaintReviewQueue` kuyruğunda `app.moderation.review.appeal-admin-review-window` süresince bekler. Admin üstlenince kayıt commit sonrası Redis kuyruğundan çıkar; süre dolarsa Aura AI devralır ve açık görev `EXPIRED_TO_AI` olur.
- **Admin kararları Aura gibi bildirilir:** `apply-next-step` `ComplaintReviewedEvent`, `decideAppeal` `AppealReviewedEvent` yayınlar; taraflar AI kararıyla aynı bildirim ve e-postayı alır.
- **Aylık performans (`AdminAccountService`):** `AdminProfileDto` canlı olarak `assignedOpenTaskCount`, `activeTaskCount`, `monthlyClosedTasks`, `totalClosedTasks` ve `avgResolutionMinutes` taşır (tüm adminler için tek gruplu sorgu, `AdminTaskRepository.metricsByAdmin`); `GET /api/v1/admin/accounts/{id}/monthly-stats` son 6 ayı döner.

---

## 5. Yardım Talepleri (Sipariş ve Ödeme Kayıtlarından)

- Kullanıcı her sipariş detayında ve ödeme makbuzunda "Yardım iste" butonuyla talep açar (`POST /api/v1/support-requests`). Talep `support_requests` tablosunda `SUP-YYYY-NNNN` numarasıyla, seçilen kalemler `support_request_items` tablosunda tutulur.
- Sipariş birden fazla kalem içerebilir: alıcı tüm kalemleri, satıcı yalnızca kendi sattığı kalemleri seçebilir. Çok kalemli sipariş talebinde en az bir kalem seçmek zorunludur; ödeme talebi ödemenin kendi kalemine bağlanır ya da ödemenin tamamı hakkında kalır.
- Aynı kayıt için aynı anda tek açık talep olabilir (`SUPPORT_REQUEST_ALREADY_OPEN`). Eşzamanlı gönderimleri `V71__unique_open_tasks_and_support_requests.sql` partial unique index'leri keser; aynı kayıt için tek açık görev kuralı da (`uq_admin_tasks_open_reference`) aynı migration'dadır.
- İki admin aynı talebi aynı anda yanıtlarsa yalnızca biri kazanır: `SupportRequestRepository.resolveIfOpen` talebi sadece hâlâ açıksa kapatır, ikinci yanıt `SUPPORT_REQUEST_ALREADY_RESOLVED` alır.
- Üstlenilmiş bir talebin görevi başka admine taşınırsa talebin `assigned_admin_id` alanı da yeni admine geçer (`SupportRequestRepository.reassignHandler`).
- Talep commit sonrası `SupportRequestSubmittedEvent` ile `SUPPORT_REQUEST` görevine dönüşür ve müsait admine atanır; oluşmayan görevler `AdminSupportService.reconcileMissingTasks` ile tamamlanır.
- Admin yanıtı (`POST /api/v1/admin/support-requests/{id}/resolve`) talebi `RESOLVED` yapar, görevi kapatır, audit kaydı yazar ve kullanıcıya `SUPPORT_REQUEST_RESOLVED` bildirimi gönderir. Kurallar: [`support/README.md`](../src/main/java/com/serhat/secondhand/support/README.md).

---

## 6. Operasyonel Modüller ve Bağlantılı Görünümler

Her liste id, görev referansı (`AdminTaskRefDto`) ve taraf referansı döner; detay uçları ilişkili sayıları, yaptırım basamağını ve kaydın admin işlem geçmişini (`AdminAuditTrailService`, `AuditLog` detayındaki `target=<tip>:<id>` alanından) taşır. Böylece admin bir kayıttan ilgili kullanıcıya, siparişe, ilana veya şikayete arama yapmadan geçer.

| Alan | Backend Controller | Temel Kurallar |
| :--- | :--- | :--- |
| Görev Kuyruğu | `AdminTaskController` | Bana atananlar, havuz ve tüm görevler; üstlenme, yeniden atama, yalnızca manuel görevde kapatma. |
| Yöneticiler | `AdminAccountController` | `ADM-YYYY-NNNN` oluşturma, çalışma durumu, yük, durum değişikliği, 6 aylık performans. |
| Kullanıcılar | `AdminUserController` | Detay (`AdminUserDetailDto`, kısıtlama geçmişi dahil), oturum iptali. |
| Kısıtlama paneli | `AdminSanctionController` | `/admin/sanctions`: onay bekleyenler önce gelir; durum, kapsam, gerekçe, kaynak, yakında bitecek ve politika sapması filtreleri; yazdıkça arama (kısıtlama no, ad soyad, e-posta, kullanıcı no); sayaçlar (`AdminSanctionStatsDto`). |
| Kısıtlamalar | `AdminSanctionController` | Seçili eylemlere (sohbet, ilan, teklif, checkout) bitişli kısıt (`ADMIN_RESTRICTION_END_REQUIRED`) veya hesap kapatma; zorunlu gerekçe kategorisi, kullanıcı mesajı ve iç not; şikayet, yardım talebi ve sipariş bağlantısı (`ADMIN_SANCTION_LINK_INVALID`); bitiş değiştirme ve gerekçeli kaldırma. Her değişiklik kullanıcıya e-posta (`SANCTION_*`) ve `ACCOUNT_SANCTION` bildirimi gönderir, `USER_SANCTION_*` audit kaydı yazar. Hesap kapatma ikinci bir adminin onayını bekler (`PENDING_APPROVAL`, `SANCTION_APPROVAL` görevi, talep sahibi onaylayamaz ve görevi alamaz); onaylanınca tüm ilanları askıya alır, oturumları kapatır ve kargolanmamış tek satıcılı satışları iptal eder (`UserBannedEvent`). Modal, `SanctionEscalationPolicy` önerisini gösterir: gerekçe kategorisine göre temel kapsam ve süre, son 180 gündeki kısıtlamalara göre artan seviye (1: süre iki katı, 2: tüm işlemler en az 30 gün, 3+: hesap kapatma); öneriden hafif seçim `policy_followed = false` olarak kaydedilir. |
| İlanlar | `AdminListingController` | Satıcı filtresi, şikayet sayısı, gerekçeli ve itiraz edilebilir pasife alma. |
| Şikayet & İtiraz | `AdminModerationController` | Kullanıcı ve ilan filtresi, `AdminComplaintCaseDto` dosya görünümü, yaptırım basamağı, itiraz kararı. |
| Sipariş & Escrow | `AdminOrderController` | Alıcı ve satıcı filtresi; kalemler, kalem bazlı escrow, ödeme kayıtları, yardım talepleri (salt okunur). |
| Yardım Talepleri | `AdminSupportController` | Liste, detay, yanıtla ve kapat. |
| Duyurular | `AdminBroadcastController` | Zero-fan-out sistem bildirimi (`SYSTEM_ANNOUNCEMENT`) + audit kaydı. |
| Outbox & Audit | `OutboxAdminController`, `AuditLogController` | `FAILED` outbox olaylarını yeniden kuyruğa alma ve denetim kaydı arama. |

---

## 7. Frontend Mimarisi ve Interceptor İzolasyonu

- **Ayrı oturum provider'ı (`AdminAuthContext` + `AdminRoute`):** `/admin/login` ve `/admin/*` rotaları `AdminAuthProvider` ile sarılır; oturum `GET /v1/admin/auth/me` ile yönetilir, token `localStorage` üzerinde tutulmaz.
- **Axios 401 kuyruğu (`interceptors.js`):** `/v1/admin/**` isteklerindeki `401` yanıtları yalnızca `/v1/admin/auth/refresh` ucuna yönlendirilir; müşteri oturumu etkilenmez.
- **Bağlantılı sayfalar:** filtreler URL'de tutulur (`useAdminUrlFilters`), kayıt sayfaları (`AdminComplaintCasePage`, `AdminSupportDetailPage`, `AdminUserDetailPage`, `AdminOrderDetailPage`) görevi `AdminTaskStrip` ile gösterir. Durum seçici (`AdminAvailabilitySwitch`) shell menüsünün altındadır. Ayrıntı: [`secondhand-frontend/src/admin/README.md`](../secondhand-frontend/src/admin/README.md).
- **Giriş sayfası ve canlı kuyruklar:** ayrı bir genel bakış sayfası yoktur; `/admin` görevler sayfasına yönlenir, admin kendi kapattığı görevleri ve aylık sayılarını `/admin/closed-tasks` sayfasında görür; "Bana atananlar" sekmesi yalnızca açık ve üstlenilmiş görevleri (`open=true`) gösterir. Dikkat isteyen işler menüde sayı badge'iyle görünür: üzerinizdeki görevler (oturum profilinden), bekleyen itirazlar, yanıt süresi dolan yardım talepleri, onay bekleyen hesap kapatmalar ve başarısız outbox kayıtları (`GET /api/v1/admin/nav-counts`, `AdminNavCountService`, instance başına 15 sn paylaşılan sonuç). Görevler, moderasyon, yardım talepleri ve yaptırım ekranları sekme görünürken `ADMIN_LIVE_REFRESH_MS` (30 sn) aralıkla yenilenir. Şikayet ve yardım listelerindeki "Açık olanlar" seçimi `open=true` filtresidir (`AdminModerationService.OPEN_COMPLAINT_STATUSES`, `AdminSupportService.OPEN_SUPPORT_STATUSES`).
- **Müşteri tarafı:** "Yardım iste" butonu `OrderDetailsModal` ve `PaymentReceiptModal` içindedir, talepler `/support-requests` sayfasında listelenir ([`secondhand-frontend/src/support/README.md`](../secondhand-frontend/src/support/README.md)).

---

## 8. Doğrulama Özeti

- **Unit testler:** `AdminAccountAndTaskServiceTest`, `AdminTaskAssignmentServiceTest`, `AdminModerationAppealSlaTest`, `AdminSupportServiceResolveTest`, `AdminUserRestrictionExpiryTest`, `AdminSanctionServiceTest`, `SanctionEscalationPolicyTest`, `SearchTextTest`, `UserSanctionServiceTest`, `UserSanctionNotificationListenerTest`, `AdminListingDeactivationTest`, `AdminBroadcastServiceTest`, `SupportRequestValidatorTest`, `ComplaintQueueRecoveryTest`, `OutboxAdminServiceListTest`, `OutboxAdminServiceTest`.
- **Statik ve kontrat doğrulama:** `./scripts/verify.sh` (sıfır emoji, doküman tutarlılığı, frontend endpoint'lerinin backend mapping'leriyle eşleşmesi, çeviri sözlükleri) ve `npm run lint && npm run build`.
