import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ShoppingBag, X } from 'lucide-react';
import { Button, PageHeader } from '../../common/components/ui/index.js';
import { selectCompact } from '../../common/components/forms/inputStyles.js';
import { ROUTES } from '../../common/constants/routes.js';
import { useAdminOrders } from '../hooks/useAdminQueries.js';
import { useAdminUrlFilters } from '../hooks/useAdminUrlFilters.js';
import { enumOptions } from '../constants/adminLabels.js';
import { fmtDateTime, fmtMoney } from '../utils/adminFormat.js';
import AdminStatusDot from '../components/AdminStatusDot.jsx';
import AdminTable, { AdminCell } from '../components/AdminTable.jsx';
import AdminQueryState from '../components/AdminQueryState.jsx';
import AdminSearchField from '../components/AdminSearchField.jsx';
import { AdminUserLink, adminLinkClass } from '../components/AdminEntityLink.jsx';

const DEFAULTS = { orderNumber: '', status: '', paymentStatus: '', buyerId: '', sellerId: '', page: 0 };

/** Order search. The order page shows lines, escrow, payment records and help requests together. */
const AdminOrdersPage = () => {
  const { t } = useTranslation();
  const [filters, setFilter] = useAdminUrlFilters(DEFAULTS);

  const orders = useAdminOrders({
    orderNumber: filters.orderNumber || undefined,
    status: filters.status || undefined,
    paymentStatus: filters.paymentStatus || undefined,
    buyerId: filters.buyerId || undefined,
    sellerId: filters.sellerId || undefined,
    page: filters.page,
    size: 20,
  });
  const rows = orders.data?.content ?? [];
  const scope = filters.buyerId
    ? t('admin_scope_buyer', 'Alıcı #{{id}}', { id: filters.buyerId })
    : filters.sellerId
      ? t('admin_scope_seller', 'Satıcı #{{id}}', { id: filters.sellerId })
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('admin_orders_title', 'Siparişler')}
        subtitle={t('admin_orders_subtitle', 'Salt okunur görünüm; bakiye ve güvence kayıtları buradan değiştirilmez.')}
      />

      <div className="flex flex-wrap items-center gap-2">
        <AdminSearchField
          value={filters.orderNumber}
          onSearch={(v) => setFilter('orderNumber', v)}
          placeholder={t('admin_orders_search', 'Sipariş no, alıcı, satıcı veya ürün')}
          className="relative min-w-0 flex-1 sm:max-w-xs"
        />
        <select
          value={filters.status}
          onChange={(e) => setFilter('status', e.target.value)}
          className={selectCompact}
          aria-label={t('admin_filter_order_status', 'Sipariş durumu')}
        >
          {enumOptions(t, 'orderStatus', t('admin_all_order_statuses', 'Tüm sipariş durumları')).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          value={filters.paymentStatus}
          onChange={(e) => setFilter('paymentStatus', e.target.value)}
          className={selectCompact}
          aria-label={t('admin_filter_payment_status', 'Ödeme durumu')}
        >
          {enumOptions(t, 'paymentStatus', t('admin_all_payment_statuses', 'Tüm ödeme durumları')).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {scope && (
          <Button variant="ghost" size="sm" onClick={() => setFilter({ buyerId: '', sellerId: '' })}>
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {scope}
          </Button>
        )}
      </div>

      <AdminQueryState
        query={orders}
        isEmpty={rows.length === 0}
        emptyIcon={ShoppingBag}
        emptyTitle={t('admin_orders_empty', 'Sipariş bulunamadı')}
        emptyDescription={t('admin_orders_empty_desc', 'Aramayı veya filtreleri değiştirin.')}
      >
        <AdminTable
          columns={[
            { key: 'order', label: t('admin_col_order', 'Sipariş') },
            { key: 'buyer', label: t('admin_col_buyer', 'Alıcı') },
            { key: 'status', label: t('admin_col_status', 'Durum') },
            { key: 'total', label: t('admin_col_total', 'Tutar'), align: 'right' },
          ]}
          page={filters.page}
          totalPages={orders.data?.totalPages ?? 0}
          onPageChange={(p) => setFilter('page', p)}
        >
          {rows.map((o) => (
            <tr key={o.id} className="transition-colors duration-150 hover:bg-background-secondary">
              <AdminCell>
                <Link
                  to={ROUTES.ADMIN_ORDER_DETAIL(o.orderNumber)}
                  className={`${adminLinkClass} font-medium tabular-nums`}
                >
                  {o.orderNumber}
                </Link>
                <p className="tabular-nums text-text-tertiary">
                  {fmtDateTime(o.createdAt)} · {t('admin_support_items', '{{n}} kalem', { n: o.itemCount })}
                </p>
              </AdminCell>
              <AdminCell className="max-w-xs">
                <AdminUserLink id={o.buyerId} label={o.buyerName || o.buyerEmail} />
                <p className="truncate text-text-tertiary">{o.buyerEmail}</p>
              </AdminCell>
              <AdminCell>
                <AdminStatusDot group="orderStatus" value={o.status} />
                <span className="block">
                  <AdminStatusDot group="paymentStatus" value={o.paymentStatus} />
                </span>
              </AdminCell>
              <AdminCell align="right" className="whitespace-nowrap tabular-nums text-text-price">
                {fmtMoney(o.totalAmount, o.currency)}
              </AdminCell>
            </tr>
          ))}
        </AdminTable>
      </AdminQueryState>
    </div>
  );
};

export default AdminOrdersPage;
