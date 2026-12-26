import { useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ROUTES } from '../../common/constants/routes.js';
import { getPrefilterSelectors } from '../config/listingConfig.js';
import { readListingCategory } from '../config/listingTypeMeta.js';
import ListingPrefilterSelectionFlow from '../components/ListingPrefilterSelectionFlow.jsx';

const ListingsPrefilterPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const flow = searchParams.get('flow') === 'create' ? 'create' : 'browse';
  const category = readListingCategory(searchParams);

  useEffect(() => {
    const pageTitle =
      flow === 'create' ? t('prefilter_title_create', 'İlan ver') : t('prefilter_title_browse', 'Kategoriler');
    document.title = `${pageTitle} | SecondHand`;
    return () => {
      document.title = 'SecondHand';
    };
  }, [flow, t]);

  const handleBrowseComplete = useCallback(
    ({ listingType, selection }) => {
      const selectors = getPrefilterSelectors(listingType);
      const params = new URLSearchParams();
      params.set('category', listingType);
      selectors.forEach((sel) => {
        const v = selection[sel.initialDataKey];
        if (v) params.set(sel.paramKey, v);
      });
      navigate(`${ROUTES.LISTINGS}?${params.toString()}`);
    },
    [navigate],
  );

  const handleBrowseCancel = useCallback(() => {
    navigate(ROUTES.LISTINGS);
  }, [navigate]);

  const handleSellComplete = useCallback(
    (payload) => {
      navigate(ROUTES.CREATE_LISTING, {
        state: { fromListingPrefilter: true, ...payload },
      });
    },
    [navigate],
  );

  const handleSellCancel = useCallback(() => {
    navigate(ROUTES.MY_LISTINGS);
  }, [navigate]);

  if (flow === 'create') {
    return <ListingPrefilterSelectionFlow mode="create" onComplete={handleSellComplete} onCancel={handleSellCancel} />;
  }

  // Keyed by category: a link to another category starts its questions from the beginning.
  return (
    <ListingPrefilterSelectionFlow
      key={category ?? 'all'}
      mode="browse"
      initialType={category}
      onComplete={handleBrowseComplete}
      onCancel={handleBrowseCancel}
    />
  );
};

export default ListingsPrefilterPage;
