import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart3, ShieldBan, ShieldCheck, UserPlus } from 'lucide-react';
import { adminApi } from '../services/adminApi.js';
import { useAdminAuth } from '../context/AdminAuthContext.jsx';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { Alert, Button, Modal, PageHeader, Skeleton } from '../../common/components/ui/index.js';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import AdminActionReasonModal from '../components/AdminActionReasonModal.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useAdminAccountMonthlyStats, useAdminAccounts, useAdminMutation } from '../hooks/useAdminQueries.js';
import { enumLabel, enumOptions } from '../constants/adminLabels.js';

import AdminQueryState from '../components/AdminQueryState.jsx';
import AdminTable, { AdminCell } from '../components/AdminTable.jsx';
import AdminStatusDot from '../components/AdminStatusDot.jsx';
import { adminLinkClass } from '../components/AdminEntityLink.jsx';
import { fmtDateTime } from '../utils/adminFormat.js';
import { ROUTES } from '../../common/constants/routes.js';
import { Link } from 'react-router-dom';

const AdminAccountsPage = () => {
  const { t } = useTranslation();
  const { admin: currentAdmin } = useAdminAuth();
  const notification = useNotification();

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    department: 'OPERATIONS',
    title: '',
    reason: '',
  });

  const [statusTarget, setStatusTarget] = useState(null);
  const [statsAdmin, setStatsAdmin] = useState(null);

  const accountsQuery = useAdminAccounts();
  const statsQuery = useAdminAccountMonthlyStats(statsAdmin?.id);

  const createMutation = useAdminMutation((payload) => adminApi.createAccount(payload), {
    onSuccess: (created) => {
      notification.showSuccess(t('admin_account_created_title', 'Yönetici oluşturuldu'), created.adminNo);
      setCreateOpen(false);
      setForm({ fullName: '', email: '', password: '', department: 'OPERATIONS', title: '', reason: '' });
    },
    onError: (err) => {
      notification.showError(
        t('admin_action_failed', 'İşlem başarısız'),
        getErrorMessage(err, t('admin_account_create_error', 'Yönetici oluşturulamadı.')),
      );
    },
  });

  const statusMutation = useAdminMutation(
    ({ id, status, reason }) => adminApi.updateAccountStatus(id, { status, reason }),
    {
      onSuccess: () => {
        notification.showSuccess(
          t('admin_saved', 'Kaydedildi'),
          t('admin_account_status_updated', 'Yönetici durumu güncellendi.'),
        );
        setStatusTarget(null);
      },
      onError: (err) => {
        notification.showError(
          t('admin_action_failed', 'İşlem başarısız'),
          getErrorMessage(err, t('admin_account_status_error', 'Durum güncellenemedi.')),
        );
      },
    },
  );

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    createMutation.mutate({
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      password: form.password,
      department: form.department,
      title: form.title.trim() || null,
      reason: form.reason.trim(),
    });
  };

  const accounts = accountsQuery.data ?? [];
  const maxStatCount = Math.max(1, ...(statsQuery.data ?? []).map((s) => s.closedCount));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin_accounts_title', 'Yöneticiler ve Aylık Performans')}
        subtitle={t(
          'admin_accounts_subtitle',
          'Müşteri hesaplarından tamamen ayrıştırılmış yönetici hesapları, Admin No kayıtları ve görev kapatma istatistikleri.',
        )}
        actions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              createMutation.reset();
              setCreateOpen(true);
            }}
          >
            <UserPlus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {t('admin_account_new', 'Yeni Yönetici Ekle')}
          </Button>
        }
      />

      <AdminQueryState
        query={accountsQuery}
        isEmpty={accounts.length === 0}
        emptyTitle={t('admin_accounts_empty', 'Kayıtlı yönetici bulunamadı')}
        emptyDescription={t('admin_accounts_empty_desc', 'Yeni bir yönetici hesabı oluşturarak başlayın.')}
      >
        <AdminTable
          columns={[
            { key: 'admin', label: t('admin_acc_col_name', 'Yönetici') },
            { key: 'availability', label: t('admin_acc_col_availability', 'Çalışma durumu') },
            { key: 'load', label: t('admin_acc_col_load', 'Atanan / üzerinde'), align: 'right' },
            { key: 'monthly', label: t('admin_acc_col_monthly', 'Bu ay'), align: 'right' },
            { key: 'avg', label: t('admin_acc_col_avg', 'Ort. çözüm'), align: 'right' },
            { key: 'actions', label: '', align: 'right' },
          ]}
        >
          {accounts.map((acc) => {
            const isSelf = currentAdmin?.id === acc.id;
            const nextStatus = acc.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
            return (
              <tr key={acc.id} className="transition-colors duration-150 hover:bg-background-secondary">
                <AdminCell>
                  <p className="font-medium text-text-primary">
                    {acc.fullName}
                    {isSelf && <span className="ml-2 font-normal text-text-tertiary">({t('admin_you', 'Siz')})</span>}
                  </p>
                  <p className="text-text-tertiary">
                    <span className="tabular-nums">{acc.adminNo}</span> · {acc.email}
                  </p>
                  <p className="text-text-tertiary">
                    {[acc.department && enumLabel(t, 'department', acc.department), acc.title]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </AdminCell>
                <AdminCell>
                  {acc.status === 'ACTIVE' ? (
                    <AdminStatusDot group="availability" value={acc.availability} />
                  ) : (
                    <AdminStatusDot group="adminStatus" value={acc.status} />
                  )}
                  {acc.availabilityChangedAt && (
                    <span className="block tabular-nums text-text-tertiary">
                      {fmtDateTime(acc.availabilityChangedAt)}
                    </span>
                  )}
                </AdminCell>
                <AdminCell align="right" className="tabular-nums">
                  <Link to={`${ROUTES.ADMIN_TASKS}?view=all&assignedAdminId=${acc.id}`} className={adminLinkClass}>
                    {acc.assignedOpenTaskCount ?? 0} / {acc.activeTaskCount ?? 0}
                  </Link>
                </AdminCell>
                <AdminCell align="right" className="tabular-nums font-medium text-text-primary">
                  {acc.monthlyClosedTasks}
                </AdminCell>
                <AdminCell align="right" className="tabular-nums text-text-secondary">
                  {acc.avgResolutionMinutes != null
                    ? t('admin_minutes', '{{n}} dk', { n: Math.round(acc.avgResolutionMinutes) })
                    : '-'}
                </AdminCell>
                <AdminCell align="right" className="whitespace-nowrap">
                  <div className="inline-flex items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setStatsAdmin(acc)}>
                      <BarChart3 className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                      {t('admin_acc_stats_btn', '6 ay')}
                    </Button>
                    {!isSelf && (
                      <Button
                        variant={nextStatus === 'SUSPENDED' ? 'destructive' : 'secondary'}
                        size="sm"
                        onClick={() => setStatusTarget({ account: acc, nextStatus })}
                      >
                        {nextStatus === 'SUSPENDED' ? (
                          <ShieldBan className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                        ) : (
                          <ShieldCheck className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                        )}
                        {nextStatus === 'SUSPENDED'
                          ? t('admin_acc_suspend', 'Askıya al')
                          : t('admin_acc_activate', 'Aktifleştir')}
                      </Button>
                    )}
                  </div>
                </AdminCell>
              </tr>
            );
          })}
        </AdminTable>
      </AdminQueryState>

      {/* Create Admin Account Modal */}
      <Modal
        isOpen={createOpen}
        onClose={createMutation.isPending ? () => {} : () => setCreateOpen(false)}
        title={t('admin_acc_create_title', 'Yeni Yönetici Hesabı Oluştur')}
        size="md"
        footer={
          <>
            <Button variant="soft" onClick={() => setCreateOpen(false)} disabled={createMutation.isPending}>
              {t('cancel', 'Vazgeç')}
            </Button>
            <Button type="submit" form="admin-create-form" disabled={createMutation.isPending}>
              {createMutation.isPending
                ? t('saving', 'Oluşturuluyor...')
                : t('admin_acc_create_submit', 'Yönetici Oluştur')}
            </Button>
          </>
        }
      >
        <form id="admin-create-form" onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-text-primary mb-1.5">
                {t('admin_acc_fullname', 'Ad Soyad')}
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                className={inputNormal}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-text-primary mb-1.5">
                {t('admin_acc_email', 'Kurumsal E-posta')}
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                className={inputNormal}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-text-primary mb-1.5">
                {t('admin_acc_department', 'Departman')}
              </label>
              <select
                value={form.department}
                onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                className={inputNormal}
              >
                {enumOptions(t, 'department').map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-text-primary mb-1.5">
                {t('admin_acc_title_field', 'Ünvan (İsteğe Bağlı)')}
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder={t('admin_acc_title_placeholder', 'Örn: Moderasyon Sorumlusu')}
                className={inputNormal}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-text-primary mb-1.5">
              {t('admin_acc_password', 'Geçici Şifre (En az 8 karakter)')}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              className={inputNormal}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-text-primary mb-1.5">
              {t('admin_acc_reason', 'Oluşturma Gerekçesi (Denetim Kaydı)')}
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={form.reason}
              onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
              placeholder={t('admin_acc_reason_placeholder', 'Örn: Moderasyon ekibine yeni katılım')}
              className={inputNormal}
            />
          </div>
        </form>
      </Modal>

      {/* 6-Month Performance Modal */}
      <Modal
        isOpen={Boolean(statsAdmin)}
        onClose={() => setStatsAdmin(null)}
        title={statsAdmin ? `${statsAdmin.adminNo} · ${statsAdmin.fullName}` : ''}
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">
            {t('admin_acc_monthly_desc', 'Son 6 ayda kapatılan görev sayıları')}
          </p>
          {statsQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : statsQuery.isError ? (
            <Alert message={getErrorMessage(statsQuery.error, t('admin_acc_stats_error', 'İstatistik yüklenemedi.'))} />
          ) : (
            <div className="space-y-2.5">
              {(statsQuery.data ?? []).map((item) => {
                const widthPct = Math.round((item.closedCount / maxStatCount) * 100);
                return (
                  <div key={item.yearMonth} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-text-primary tabular-nums">{item.yearMonth}</span>
                      <span className="text-text-secondary tabular-nums">
                        {t('admin_acc_stat_count', '{{n}} görev', { n: item.closedCount })}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-background-tertiary overflow-hidden">
                      <div
                        className="h-full rounded-full bg-accent-teal transition duration-150"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>

      {/* Suspend / Activate Reason Modal */}
      <AdminActionReasonModal
        open={Boolean(statusTarget)}
        title={
          statusTarget?.nextStatus === 'SUSPENDED'
            ? t('admin_acc_suspend_title', 'Yönetici Hesabını Askıya Al')
            : t('admin_acc_activate_title', 'Yönetici Hesabını Aktifleştir')
        }
        description={
          statusTarget
            ? statusTarget.nextStatus === 'SUSPENDED'
              ? t(
                  'admin_acc_suspend_desc',
                  '{{no}} ({{email}}): askıya alındığında tüm aktif oturumlar anında sonlandırılır.',
                  {
                    no: statusTarget.account.adminNo,
                    email: statusTarget.account.email,
                  },
                )
              : t('admin_acc_activate_desc', '{{no}} ({{email}}) yeniden giriş yapabilir ve görev alabilir.', {
                  no: statusTarget.account.adminNo,
                  email: statusTarget.account.email,
                })
            : ''
        }
        confirmLabel={
          statusTarget?.nextStatus === 'SUSPENDED'
            ? t('admin_acc_suspend', 'Askıya al')
            : t('admin_acc_activate', 'Aktifleştir')
        }
        confirmVariant={statusTarget?.nextStatus === 'SUSPENDED' ? 'destructive' : 'primary'}
        isPending={statusMutation.isPending}
        onClose={() => setStatusTarget(null)}
        onConfirm={(reason) => {
          if (statusTarget) {
            statusMutation.mutate({
              id: statusTarget.account.id,
              status: statusTarget.nextStatus,
              reason,
            });
          }
        }}
      />
    </div>
  );
};

export default AdminAccountsPage;
