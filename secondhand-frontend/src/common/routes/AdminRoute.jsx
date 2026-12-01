import { useTranslation } from 'react-i18next';
import { Navigate, useLocation } from 'react-router-dom';
import { useAdminAuth } from '../../admin/context/AdminAuthContext.jsx';
import { ROUTES } from '../constants/routes.js';
import Skeleton from '../components/ui/Skeleton.jsx';

/** Guards /admin/* routes using the isolated AdminAuthContext (separate from customer auth). */
const AdminRoute = ({ children }) => {
  const { t } = useTranslation();
  const { isAuthenticated, isLoading } = useAdminAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8" aria-busy="true" aria-label={t('loading')}>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.ADMIN_LOGIN} state={{ from: location }} replace />;
  }

  return children;
};

export default AdminRoute;
