import { Link } from 'react-router-dom';
import { ROUTES } from '../../common/constants/routes.js';

const LINK = 'text-text-link hover:underline underline-offset-2 transition-colors duration-150';

const AdminLink = ({ to, children, title, className = '' }) => (
  <Link to={to} title={title} className={`${LINK} ${className}`}>
    {children}
  </Link>
);

// Every record an admin sees links to its own admin page, so a case can be followed without searching.
export const AdminUserLink = ({ id, label, className }) =>
  id ? (
    <AdminLink to={ROUTES.ADMIN_USER_DETAIL(id)} title={label} className={className}>
      {label || `#${id}`}
    </AdminLink>
  ) : (
    <span>{label || '-'}</span>
  );

export const AdminOrderLink = ({ orderNumber, label, className }) =>
  orderNumber ? (
    <AdminLink to={ROUTES.ADMIN_ORDER_DETAIL(orderNumber)} className={`tabular-nums ${className || ''}`}>
      {label || orderNumber}
    </AdminLink>
  ) : (
    <span>-</span>
  );

export const AdminComplaintLink = ({ id, label, className }) =>
  id ? (
    <AdminLink to={ROUTES.ADMIN_COMPLAINT_CASE(id)} className={className}>
      {label || id}
    </AdminLink>
  ) : (
    <span>-</span>
  );

export const AdminSupportLink = ({ id, label, className }) =>
  id ? (
    <AdminLink to={ROUTES.ADMIN_SUPPORT_DETAIL(id)} className={`tabular-nums ${className || ''}`}>
      {label || `#${id}`}
    </AdminLink>
  ) : (
    <span>-</span>
  );

/** Opens the public listing page in a new tab; admins see it exactly as buyers do. */
export const AdminListingLink = ({ id, listingNo, title, className }) =>
  id ? (
    <a
      href={ROUTES.LISTING_DETAIL(id)}
      target="_blank"
      rel="noreferrer"
      className={`${LINK} ${className || ''}`}
      title={title}
    >
      {title || listingNo || id}
    </a>
  ) : (
    <span>{title || listingNo || '-'}</span>
  );

// eslint-disable-next-line react-refresh/only-export-components
export const adminLinkClass = LINK;
