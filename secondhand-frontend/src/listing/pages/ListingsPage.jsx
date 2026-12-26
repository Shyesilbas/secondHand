import { useTranslation } from 'react-i18next';
import { useEnums } from '../../common/hooks/useEnums.js';
import { useListingEngine } from '../hooks/useListingEngine.js';
import ListingsModuleLayout from '../components/ListingsModuleLayout.jsx';

const ListingsPage = () => {
  const { t } = useTranslation();
  const engine = useListingEngine({ mode: 'browse' });
  const { getListingTypeLabel } = useEnums();

  return (
    <ListingsModuleLayout
      mode="browse"
      engine={engine}
      getListingTypeLabel={getListingTypeLabel}
      title={t('all_listings', 'Tüm ilanlar')}
    />
  );
};

export default ListingsPage;
