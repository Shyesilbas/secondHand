import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, LogOut, ShieldBan, Timer } from 'lucide-react';
import { Button, ErrorState, PageHeader, Skeleton } from '../../common/components/ui/index.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { ROUTES } from '../../common/constants/routes.js';
import { adminApi } from '../services/adminApi.js';
import { useAdminMutation, useAdminUserDetail } from '../hooks/useAdminQueries.js';
import { fmtDateTime, fullName } from '../utils/adminFormat.js';
import AdminSection, { AdminField, AdminFieldGrid } from '../components/AdminSection.jsx';
import AdminStatusDot from '../components/AdminStatusDot.jsx';
import AdminAuditTrail from '../components/AdminAuditTrail.jsx';
import AdminActionReasonModal from '../components/AdminActionReasonModal.jsx';
import AdminSanctionModal from '../components/AdminSanctionModal.jsx';
import AdminSanctionList from '../components/AdminSanctionList.jsx';

const StatTile = ({ label, value, sub, to }) => (
  <Link
    to={to}
    className="block rounded-md border border-border-light bg-background-primary px-4 py-3 shadow-sm transition hover:border-border hover:shadow-md"
  >
    <p className="text-sm text-text-tertiary">{label}</p>
    <p className="mt-1 text-lg font-semibold tabular-nums text-text-primary">{value}</p>
    {sub && <p className="text-sm tabular-nums text-text-tertiary">{sub}</p>}
  </Link>
);

/** One user across the platform: standing, activity counts that open the filtered lists, and account actions. */
const AdminUserDetailPage = () => {
  const { userId } = useParams();
  const { t } = useTranslation();
  const { showSuccess, showError } = useNotification();
  const detail = useAdminUserDetail(userId);
  const [action, setAction] = useState(null);

  const done = (message) => () => {
    setAction(null);
    showSuccess(t('admin_saved', 'Kaydedildi'), message);
  };
  const failed = (fallback) => (err) =>
    showError(t('admin_action_failed', 'İşlem başarısız'), getErrorMessage(err, fallback));

  const revoke = useAdminMutation((reason) => adminApi.revokeUserSessions(userId, { reason }), {
    onSuccess: done(t('admin_user_sessions_revoked', 'Tüm oturumlar kapatıldı.')),
    onError: failed(t('admin_user_sessions_error', 'Oturumlar kapatılamadı.')),
  });

  if (detail.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/3" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      </div>
    );
  }
  if (detail.isError) {
    return (
      <ErrorState
        description={getErrorMessage(detail.error, t('admin_user_load_error', 'Kullanıcı yüklenemedi.'))}
        onRetry={() => detail.refetch()}
      />
    );
  }

  const d = detail.data;
  const u = d.summary;
  const blocked = u.accountStatus === 'BLOCKED';
  const activeSanctions = (d.sanctions ?? []).filter((s) => s.effective);

  return (
    <div className="space-y-6">
      <PageHeader
        back={
          <Link
            to={ROUTES.ADMIN_USERS}
            className="inline-flex items-center gap-1 text-sm text-text-secondary hover:text-text-primary"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {t('admin_nav_users', 'Kullanıcılar')}
          </Link>
        }
        title={fullName(u.name, u.surname)}
        badge={<AdminStatusDot group="accountStatus" value={u.accountStatus} />}
        subtitle={`${u.email} · #${u.id}`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setAction('restrict')}>
              <Timer className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              {t('admin_user_restrict', 'Kısıtla')}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setAction('revoke')}>
              <LogOut className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              {t('admin_user_revoke', 'Oturumları kapat')}
            </Button>
            {!blocked && (
              <Button variant="danger" size="sm" onClick={() => setAction('block')}>
                <ShieldBan className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                {t('admin_user_block', 'Hesabı kapat')}
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatTile
          label={t('admin_user_stat_listings', 'İlanlar')}
          value={d.listingCount}
          sub={t('admin_user_stat_active', '{{n}} yayında', { n: d.activeListingCount })}
          to={`${ROUTES.ADMIN_LISTINGS}?sellerId=${u.id}`}
        />
        <StatTile
          label={t('admin_user_stat_purchases', 'Alışlar')}
          value={d.ordersAsBuyerCount}
          to={`${ROUTES.ADMIN_ORDERS}?buyerId=${u.id}`}
        />
        <StatTile
          label={t('admin_user_stat_sales', 'Satışlar')}
          value={d.ordersAsSellerCount}
          to={`${ROUTES.ADMIN_ORDERS}?sellerId=${u.id}`}
        />
        <StatTile
          label={t('admin_user_stat_complaints', 'Hakkındaki şikayetler')}
          value={d.complaintsAgainstCount}
          sub={t('admin_user_stat_open', '{{n}} açık', { n: d.openComplaintsAgainstCount })}
          to={`${ROUTES.ADMIN_MODERATION}?userId=${u.id}`}
        />
        <StatTile
          label={t('admin_user_stat_appeals', 'Bekleyen itiraz')}
          value={d.pendingAppealCount}
          sub={t('admin_user_stat_filed', '{{n}} şikayet bildirdi', { n: d.complaintsFiledCount })}
          to={`${ROUTES.ADMIN_MODERATION}?tab=appeals&appealStatus=&userId=${u.id}`}
        />
        <StatTile
          label={t('admin_user_stat_support', 'Yardım talepleri')}
          value={d.supportRequestCount}
          sub={t('admin_user_stat_open', '{{n}} açık', { n: d.openSupportRequestCount })}
          to={`${ROUTES.ADMIN_SUPPORT}?userId=${u.id}`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <AdminSection title={t('admin_user_account', 'Hesap')}>
            <AdminFieldGrid>
              <AdminField label={t('admin_user_phone', 'Telefon')}>{d.phoneNumber || '-'}</AdminField>
              <AdminField label={t('admin_user_joined', 'Kayıt tarihi')}>{d.accountCreationDate || '-'}</AdminField>
              <AdminField label={t('admin_user_last_login', 'Son giriş')}>{fmtDateTime(d.lastLoginDate)}</AdminField>
              <AdminField label={t('admin_user_verified', 'E-posta doğrulama')}>
                {u.accountVerified ? t('admin_yes', 'Doğrulandı') : t('admin_no', 'Doğrulanmadı')}
              </AdminField>
              <AdminField label={t('admin_user_warning_count', 'Uyarı sayısı')}>
                <span className="tabular-nums">{u.warningCount}</span>
              </AdminField>
              <AdminField label={t('admin_user_last_penalty', 'Son yaptırım')}>
                {fmtDateTime(d.lastPenalizedAt)}
              </AdminField>
            </AdminFieldGrid>
          </AdminSection>

          <AdminSanctionList
            sanctions={d.sanctions}
            title={t('admin_user_sanctions', 'Kısıtlama geçmişi')}
            emptyText={t('admin_user_no_restriction', 'Bu kullanıcıya hiç kısıtlama uygulanmadı.')}
            actions={
              activeSanctions.length > 0 ? (
                <span className="text-sm text-text-tertiary">
                  {t('admin_user_active_sanctions', '{{n}} yürürlükte', { n: activeSanctions.length })}
                </span>
              ) : null
            }
          />
        </div>
        <AdminAuditTrail entries={d.adminActions} />
      </div>

      <AdminSanctionModal
        open={action === 'restrict' || action === 'block'}
        user={u}
        defaultAccountBlock={action === 'block'}
        onClose={() => setAction(null)}
      />
      <AdminActionReasonModal
        open={action === 'revoke'}
        title={t('admin_user_revoke', 'Oturumları kapat')}
        description={t('admin_user_revoke_desc', 'Kullanıcı tüm cihazlarda yeniden giriş yapmak zorunda kalır.')}
        confirmLabel={t('admin_user_revoke', 'Oturumları kapat')}
        isPending={revoke.isPending}
        onClose={() => setAction(null)}
        onConfirm={(reason) => revoke.mutate(reason)}
      />
    </div>
  );
};

export default AdminUserDetailPage;
