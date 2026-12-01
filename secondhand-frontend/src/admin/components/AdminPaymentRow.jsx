import { useTranslation } from 'react-i18next';
import { enumLabel } from '../constants/adminLabels.js';
import { fmtDateTime, fmtMoney } from '../utils/adminFormat.js';
import AdminStatusDot from './AdminStatusDot.jsx';
import { AdminUserLink } from './AdminEntityLink.jsx';

// One payment record as a list row: type, parties, amount, result.
const AdminPaymentRow = ({ payment: p }) => {
  const { t } = useTranslation();
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 px-5 py-3 text-sm">
      <div className="min-w-0">
        <p className="font-medium text-text-primary">
          {enumLabel(t, 'transactionType', p.transactionType)}
          {p.listingTitle ? <span className="font-normal text-text-secondary"> · {p.listingTitle}</span> : null}
        </p>
        <p className="mt-0.5 text-text-tertiary">
          <AdminUserLink id={p.fromUserId} label={p.fromUserEmail || t('admin_system', 'Sistem')} />
          {' -> '}
          <AdminUserLink id={p.toUserId} label={p.toUserEmail || t('admin_system', 'Sistem')} />
        </p>
        <p className="mt-0.5 tabular-nums text-text-tertiary">
          {fmtDateTime(p.processedAt)}
          {p.providerName ? ` · ${p.providerName}` : ''}
          {' · '}
          <span title={p.id}>{String(p.id).slice(0, 8)}</span>
        </p>
      </div>
      <div className="text-right">
        <p className="font-medium tabular-nums text-text-price">{fmtMoney(p.amount, p.currency)}</p>
        <AdminStatusDot group="paymentStatus" value={p.status} tone={p.success ? undefined : 'error'} />
      </div>
    </li>
  );
};

export default AdminPaymentRow;
