import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Store } from 'lucide-react';
import { useAuthState } from '../../auth/AuthContext.jsx';
import PageContainer from '../../common/components/layout/PageContainer.jsx';
import EmptyState from '../../common/components/ui/EmptyState.jsx';
import ErrorState from '../../common/components/ui/ErrorState.jsx';
import PageHeader from '../../common/components/ui/PageHeader.jsx';
import Pagination from '../../common/components/ui/Pagination.jsx';
import { SkeletonGrid } from '../../common/components/ui/Skeleton.jsx';
import ListingCard from '../../listing/components/ListingCard.jsx';
import { LISTING_GRID_GAP, LISTING_ROW_COLUMNS } from '../../listing/components/listingGridLayout.js';
import { useShowcaseQueries } from '../hooks/queries.js';

const PAGE_SIZE = 20;

/** Every active showcase, newest first. The page number lives in the URL. */
const ShowcasesPage = () => {
  const { t } = useTranslation();
  const { user } = useAuthState();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(0, (Number.parseInt(searchParams.get('page'), 10) || 1) - 1);
  const { showcases, showcasePage, loading, error, refetch } = useShowcaseQueries({ page, size: PAGE_SIZE });
  const title = t('featured_listings', 'Öne Çıkan İlanlar');

  useEffect(() => {
    document.title = `${title} | SecondHand`;
    return () => {
      document.title = 'SecondHand';
    };
  }, [title]);

  const goToPage = (target) => {
    setSearchParams(target > 0 ? { page: String(target + 1) } : {});
    window.scrollTo({ top: 0 });
  };

  let content;
  if (loading) {
    content = <SkeletonGrid count={PAGE_SIZE} columns={LISTING_ROW_COLUMNS} gap={LISTING_GRID_GAP} />;
  } else if (error) {
    content = <ErrorState title={t('home_showcase_load_failed', 'Vitrin ilanları yüklenemedi')} onRetry={refetch} />;
  } else if (showcases.length === 0) {
    content = (
      <EmptyState
        icon={Store}
        title={t('home_showcase_empty', 'Vitrinde şu an ilan yok')}
        description={t('home_showcase_empty_desc', 'Öne çıkarılan ilanlar burada görünür.')}
      />
    );
  } else {
    content = (
      <div className={`grid ${LISTING_GRID_GAP} ${LISTING_ROW_COLUMNS}`}>
        {showcases.map((showcase) => (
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
    <div className="min-h-screen bg-background-page">
      <PageContainer className="py-8">
        <PageHeader title={title} className="mb-6" />
        {content}
        <Pagination page={page} totalPages={showcasePage?.totalPages ?? 0} onPageChange={goToPage} className="mt-10" />
      </PageContainer>
    </div>
  );
};

export default ShowcasesPage;
