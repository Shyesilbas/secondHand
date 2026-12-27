import { LISTING_STATUS } from '../../listing/types/index.js';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { EyeOff, Package, X } from 'lucide-react';
import { Button, PageHeader } from '../../common/components/ui/index.js';
import { selectCompact } from '../../common/components/forms/inputStyles.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { ROUTES } from '../../common/constants/routes.js';
import { adminApi } from '../services/adminApi.js';
import { useAdminListings, useAdminMutation } from '../hooks/useAdminQueries.js';
import { useAdminUrlFilters } from '../hooks/useAdminUrlFilters.js';
import { enumLabel, enumOptions } from '../constants/adminLabels.js';
import { fmtDateTime, fmtMoney } from '../utils/adminFormat.js';
import AdminStatusDot from '../components/AdminStatusDot.jsx';
import AdminTable, { AdminCell } from '../components/AdminTable.jsx';
import AdminQueryState from '../components/AdminQueryState.jsx';
import AdminSearchField from '../components/AdminSearchField.jsx';
import AdminActionReasonModal from '../components/AdminActionReasonModal.jsx';
import { AdminListingLink, AdminUserLink, adminLinkClass } from '../components/AdminEntityLink.jsx';

const DEFAULTS = { query: '', status: LISTING_STATUS.ACTIVE, type: '', sellerId: '', page: 0 };

/**
 * Listing moderation. Deactivating a listing opens an appealable moderation record and emails the seller,
 * so the action always carries a reason.
 */
const AdminListingsPage = () => {
  const { t } = useTranslation();
  const { showSuccess, showError } = useNotification();
  const [filters, setFilter] = useAdminUrlFilters(DEFAULTS);
  const [target, setTarget] = useState(null);

  const listings = useAdminListings({
    query: filters.query || undefined,
    status: filters.status || undefined,
    type: filters.type || undefined,
    sellerId: filters.sellerId || undefined,
    page: filters.page,
    size: 20,
  });

  const deactivate = useAdminMutation(({ id, reason }) => adminApi.deactivateListing(id, { reason }), {
    onSuccess: () => {
      setTarget(null);
      showSuccess(
        t('admin_listing_deactivated_title', 'İlan pasife alındı'),
        t('admin_listing_deactivated', 'Satıcıya gerekçeyle e-posta gönderildi.'),
      );
    },
    onError: (err) =>
      showError(
        t('admin_action_failed', 'İşlem başarısız'),
        getErrorMessage(err, t('admin_listing_deactivate_error', 'İlan pasife alınamadı.')),
      ),
  });

  const rows = listings.data?.content ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin_listings_title', 'İlanlar')}
        subtitle={t(
          'admin_listings_subtitle',
          'İlanı pasife almak satıcı için itiraz edilebilir bir moderasyon kaydı açar.',
        )}
      />

      <div className="flex flex-wrap items-center gap-2">
        <AdminSearchField
          value={filters.query}
          onSearch={(v) => setFilter('query', v)}
          placeholder={t('admin_listings_search', 'Başlık, ilan no veya satıcı')}
          className="relative min-w-0 flex-1 sm:max-w-sm"
        />
        <select
          value={filters.status}
          onChange={(e) => setFilter('status', e.target.value)}
          className={selectCompact}
          aria-label={t('admin_filter_status', 'Durum')}
        >
          {enumOptions(t, 'listingStatus', t('admin_all_statuses', 'Tüm durumlar')).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          value={filters.type}
          onChange={(e) => setFilter('type', e.target.value)}
          className={selectCompact}
          aria-label={t('admin_filter_type', 'Kategori')}
        >
          {enumOptions(t, 'listingType', t('admin_all_categories', 'Tüm kategoriler')).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {filters.sellerId && (
          <Button variant="ghost" size="sm" onClick={() => setFilter('sellerId', '')}>
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {t('admin_scope_seller', 'Satıcı #{{id}}', { id: filters.sellerId })}
          </Button>
        )}
      </div>

      <AdminQueryState
        query={listings}
        isEmpty={rows.length === 0}
        emptyIcon={Package}
        emptyTitle={t('admin_listings_empty', 'İlan bulunamadı')}
        emptyDescription={t('admin_listings_empty_desc', 'Aramayı veya filtreleri değiştirin.')}
      >
        <AdminTable
          columns={[
            { key: 'listing', label: t('admin_col_listing', 'İlan') },
            { key: 'seller', label: t('admin_seller', 'Satıcı') },
            { key: 'status', label: t('admin_col_status', 'Durum') },
            { key: 'complaints', label: t('admin_col_complaints', 'Şikayet'), align: 'right' },
            { key: 'actions', label: '', align: 'right' },
          ]}
          page={filters.page}
          totalPages={listings.data?.totalPages ?? 0}
          onPageChange={(p) => setFilter('page', p)}
        >
          {rows.map((l) => (
            <tr key={l.id} className="transition-colors duration-150 hover:bg-background-secondary">
              <AdminCell className="max-w-xs">
                <AdminListingLink id={l.id} listingNo={l.listingNo} title={l.title} className="font-medium" />
                <p className="truncate tabular-nums text-text-tertiary">
                  {l.listingNo} · {enumLabel(t, 'listingType', l.listingType)} ·{' '}
                  <span className="text-text-price">{fmtMoney(l.price, l.currency)}</span>
                </p>
                <p className="tabular-nums text-text-tertiary">{fmtDateTime(l.createdAt)}</p>
              </AdminCell>
              <AdminCell className="max-w-xs">
                <AdminUserLink id={l.sellerId} label={l.sellerName || l.sellerEmail} />
                <p className="truncate text-text-tertiary">{l.sellerEmail}</p>
              </AdminCell>
              <AdminCell>
                <AdminStatusDot group="listingStatus" value={l.status} />
              </AdminCell>
              <AdminCell align="right" className="tabular-nums">
                {l.complaintCount > 0 ? (
                  <Link to={`${ROUTES.ADMIN_MODERATION}?listingId=${l.id}`} className={adminLinkClass}>
                    {l.complaintCount}
                  </Link>
                ) : (
                  <span className="text-text-tertiary">0</span>
                )}
              </AdminCell>
              <AdminCell align="right">
                {l.status === LISTING_STATUS.ACTIVE && (
                  <Button variant="danger" size="sm" onClick={() => setTarget(l)}>
                    <EyeOff className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                    {t('admin_deactivate_listing', 'Pasife al')}
                  </Button>
                )}
              </AdminCell>
            </tr>
          ))}
        </AdminTable>
      </AdminQueryState>

      <AdminActionReasonModal
        open={Boolean(target)}
        title={t('admin_deactivate_listing_modal_title', 'İlanı pasife al')}
        description={target ? `${target.listingNo} - ${target.title}` : ''}
        confirmLabel={t('admin_deactivate_listing', 'Pasife al')}
        confirmVariant="destructive"
        isPending={deactivate.isPending}
        onClose={() => setTarget(null)}
        onConfirm={(reason) => deactivate.mutate({ id: target.id, reason })}
      />
    </div>
  );
};

export default AdminListingsPage;
