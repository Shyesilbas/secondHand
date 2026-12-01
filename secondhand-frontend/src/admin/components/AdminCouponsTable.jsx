import { useTranslation } from 'react-i18next';
import { Pencil } from 'lucide-react';
import { Button } from '../../common/components/ui/index.js';
import { enumLabel } from '../constants/adminLabels.js';
import { fmtDateTime } from '../utils/adminFormat.js';
import { audienceSummary } from '../utils/couponFormUtils.js';
import AdminStatusDot from './AdminStatusDot.jsx';
import AdminTable, { AdminCell } from './AdminTable.jsx';

/** Platform coupons in the shared admin table; the page filters and pages the rows. */
const AdminCouponsTable = ({ rows, page, totalPages, onPageChange, onOpenEdit }) => {
  const { t } = useTranslation();

  return (
    <AdminTable
      columns={[
        { key: 'code', label: t('code', 'Kod') },
        { key: 'title', label: t('title', 'Başlık') },
        { key: 'discount', label: t('discount', 'İndirim') },
        { key: 'left', label: t('global_left', 'Kalan'), align: 'right' },
        { key: 'audience', label: t('audience', 'Hedef kitle') },
        { key: 'period', label: t('period', 'Dönem') },
        { key: 'active', label: t('admin_col_status', 'Durum') },
        { key: 'edit', label: '', align: 'right' },
      ]}
      page={page}
      totalPages={totalPages}
      onPageChange={onPageChange}
    >
      {rows.map((row) => {
        const { label, hint } = audienceSummary(row, t);
        return (
          <tr key={row.id} className="transition-colors duration-150 hover:bg-background-secondary">
            <AdminCell className="font-medium tabular-nums text-text-primary">{row.code}</AdminCell>
            <AdminCell className="max-w-[12rem]">
              <p className="truncate text-text-primary">{row.title}</p>
              {row.description && <p className="truncate text-text-tertiary">{row.description}</p>}
            </AdminCell>
            <AdminCell className="whitespace-nowrap">
              <p className="text-text-tertiary">{enumLabel(t, 'discountKind', row.discountKind)}</p>
              <p className="tabular-nums text-text-primary">{row.value ?? '-'}</p>
            </AdminCell>
            <AdminCell align="right" className="whitespace-nowrap tabular-nums">
              {row.usageLimitGlobal != null ? (
                <>
                  <span className="font-medium text-text-primary">{row.usageRemainingGlobal ?? '-'}</span>
                  <span className="text-text-tertiary"> / {row.usageLimitGlobal}</span>
                </>
              ) : (
                <span className="text-text-tertiary">-</span>
              )}
            </AdminCell>
            <AdminCell>
              <p className="text-text-primary">{label}</p>
              {hint && <p className="text-text-tertiary">{hint}</p>}
            </AdminCell>
            <AdminCell className="whitespace-nowrap tabular-nums text-text-secondary">
              <p>{fmtDateTime(row.startsAt)}</p>
              <p>{fmtDateTime(row.endsAt)}</p>
            </AdminCell>
            <AdminCell className="whitespace-nowrap">
              <AdminStatusDot group="couponActive" value={String(Boolean(row.active))} />
            </AdminCell>
            <AdminCell align="right">
              <Button variant="ghost" size="sm" onClick={() => onOpenEdit(row)}>
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
                {t('edit', 'Düzenle')}
              </Button>
            </AdminCell>
          </tr>
        );
      })}
    </AdminTable>
  );
};

export default AdminCouponsTable;
