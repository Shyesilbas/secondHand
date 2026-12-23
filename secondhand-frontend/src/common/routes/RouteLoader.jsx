import { useTranslation } from 'react-i18next';
import LoadingIndicator from '../components/ui/LoadingIndicator.jsx';

/** Shown while a page's code or the session is loading. */
const RouteLoader = () => {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <LoadingIndicator size="h-12 w-12" />
        <p className="mt-4 text-sm text-text-secondary">{t('loading')}</p>
      </div>
    </div>
  );
};

export default RouteLoader;
