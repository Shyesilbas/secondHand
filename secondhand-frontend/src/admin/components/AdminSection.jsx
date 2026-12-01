import { Card } from '../../common/components/ui/index.js';

// A titled panel on an admin detail page. Lines inside are dividers only.
const AdminSection = ({ title, actions, children, padding = 'normal', className = '' }) => (
  <Card padding="none" className={className}>
    {(title || actions) && (
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-light px-5 py-3">
        {title && <h2 className="text-base font-semibold text-text-primary">{title}</h2>}
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    )}
    <div className={padding === 'none' ? '' : 'p-5'}>{children}</div>
  </Card>
);

export const AdminFieldGrid = ({ children, columns = 'sm:grid-cols-2 lg:grid-cols-3' }) => (
  <dl className={`grid grid-cols-1 gap-x-6 gap-y-4 ${columns}`}>{children}</dl>
);

export const AdminField = ({ label, children }) => (
  <div className="min-w-0">
    <dt className="text-sm text-text-tertiary">{label}</dt>
    <dd className="mt-0.5 break-words text-sm text-text-primary">{children ?? '-'}</dd>
  </div>
);

export default AdminSection;
