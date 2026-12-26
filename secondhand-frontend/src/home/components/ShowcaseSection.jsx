import { useTranslation } from 'react-i18next';
import { Store } from 'lucide-react';
import { ROUTES } from '../../common/constants/routes.js';
import { useShowcaseQueries } from '../../showcase/hooks/queries.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import ListingCard from '../../listing/components/ListingCard.jsx';
import ErrorState from '../../common/components/ui/ErrorState.jsx';
import EmptyState from '../../common/components/ui/EmptyState.jsx';
import HomeSection from './HomeSection.jsx';
import { HOME_GRID_COLUMNS, HOME_GRID_GAP, HOME_SHOWCASE_QUERY } from './homeLayout.js';

const ShowcaseSection = () => {
  const { t } = useTranslation();
  const { user } = useAuthState();
  const { showcases, loading, error, refetch } = useShowcaseQueries(HOME_SHOWCASE_QUERY);

  // The first one is the hero of the page.
  const rest = showcases.slice(1);
  if (showcases.length === 1) return null;

  let content;
  if (loading) {
    content = <HomeSection.Skeleton />;
  } else if (error) {
    content = (
      <ErrorState title={t('home_showcase_load_failed', 'Vitrin ilanları yüklenemedi')} onRetry={refetch} />
    );
  } else if (showcases.length === 0) {
    content = (
      <EmptyState
        icon={Store}
        size="compact"
        title={t('home_showcase_empty', 'Vitrinde şu an ilan yok')}
        description={t('home_showcase_empty_desc', 'Öne çıkarılan ilanlar burada görünür.')}
      />
    );
  } else {
    content = (
      <div className={`grid ${HOME_GRID_GAP} ${HOME_GRID_COLUMNS}`}>
        {rest.map(showcase => (
          <ListingCard
            key={showcase.id}
            listing={showcase.listing}
            showActions={false}
            isOwner={user?.id === showcase.listing?.sellerId}
            currentUserId={user?.id}
          />
        ))}
      </div>
    );
  }

  return (
    <HomeSection
      title={t('featured_listings', 'Öne Çıkan İlanlar')}
      linkTo={ROUTES.LISTINGS}
      linkLabel={t('see_all', 'Tümünü gör')}
    >
      {content}
    </HomeSection>
  );
};

export default ShowcaseSection;
