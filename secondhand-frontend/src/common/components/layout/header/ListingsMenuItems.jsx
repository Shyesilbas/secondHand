import HeaderMenuItem from './HeaderMenuItem.jsx';
import { getListingsMenuItems } from './headerMenuConfig.js';

const StatusPill = ({ value, label }) => (
  <span
    className="ml-auto inline-flex items-center rounded-sm border border-status-error-border bg-status-error-bg px-1.5 py-0.5 text-xs font-medium tabular-nums text-status-error-text"
    aria-label={label}
  >
    {value}
  </span>
);

/** Orders, sales and own listings with their waiting counts: shared by the desktop dropdown and the mobile menu. */
const ListingsMenuItems = ({ statuses, onClose }) => getListingsMenuItems().map((item) => (
  <HeaderMenuItem
    key={item.key}
    to={item.to}
    onClick={onClose}
    icon={item.icon}
    labelKey={item.labelKey}
    rightContent={statuses[item.key] ? <StatusPill {...statuses[item.key]} /> : null}
  />
));

export default ListingsMenuItems;
