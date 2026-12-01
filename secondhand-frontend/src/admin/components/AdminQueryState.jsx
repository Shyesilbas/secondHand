import { useTranslation } from 'react-i18next';
import { EmptyState, ErrorState, Skeleton } from '../../common/components/ui/index.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

// Loading, error and empty states for an admin query; renders children only when there is data.
const AdminQueryState = ({ query, isEmpty, emptyTitle, emptyDescription, emptyIcon, skeletonRows = 4, children }) => {
  const { t } = useTranslation();
  if (query.isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: skeletonRows }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }
  if (query.isError) {
    return (
      <ErrorState
        description={getErrorMessage(query.error, t('admin_load_error', 'Kayıtlar yüklenemedi.'))}
        onRetry={() => query.refetch()}
      />
    );
  }
  if (isEmpty) {
    return <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} size="compact" />;
  }
  return children;
};

export default AdminQueryState;
