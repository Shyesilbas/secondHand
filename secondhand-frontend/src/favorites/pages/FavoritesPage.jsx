import PageContainer from '@/common/components/layout/PageContainer';
import { useTranslation } from 'react-i18next';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Heart, List, Plus } from 'lucide-react';
import { useFavorites } from '../hooks/useFavorites.js';
import { useMyFavoriteLists, FavoriteListModal, FavoriteListCard } from '../../favoritelist/index.js';
import { LISTING_GRID_GAP, LISTING_ROW_COLUMNS } from '../../listing/components/listingGridLayout.js';
import ListingGrid from '../../listing/components/ListingGrid.jsx';
import Pagination from '../../common/components/ui/Pagination.jsx';
import { Button, EmptyState, ErrorState, PageHeader, SkeletonGrid, Tabs } from '../../common/components/ui/index.js';
import { formatDate } from '../../common/formatters.js';
import { FAVORITE_DEFAULTS, FAVORITES_PAGE_TABS } from '../favoriteConstants.js';
import { ROUTES } from '../../common/constants/routes.js';
import { getListingFavoriteCount } from '../favorites.js';

const FavoritesPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab =
    searchParams.get('tab') === FAVORITES_PAGE_TABS.LISTS ? FAVORITES_PAGE_TABS.LISTS : FAVORITES_PAGE_TABS.FAVORITES;
  const setActiveTab = (tab) => setSearchParams(tab === FAVORITES_PAGE_TABS.LISTS ? { tab } : {}, { replace: true });
  const [showCreateListModal, setShowCreateListModal] = useState(false);

  const {
    favorites = [],
    isLoading = false,
    error = null,
    pagination = {
      number: FAVORITE_DEFAULTS.PAGE,
      size: FAVORITE_DEFAULTS.PAGE_SIZE,
      totalPages: 0,
      totalElements: 0,
    },
    fetchFavorites,
    loadPage,
  } = useFavorites();

  const {
    data: myLists = [],
    isLoading: listsLoading,
    error: listsError,
    refetch: refetchLists,
  } = useMyFavoriteLists();

  const favoritedListings = useMemo(() => {
    return favorites
      .map((fav) => {
        const listing = fav?.listing;
        if (!listing) return null;
        const favoriteCount = getListingFavoriteCount(listing);
        return {
          ...listing,
          createdAt: formatDate(fav.createdAt),
          favoriteStats: {
            ...listing.favoriteStats,
            favoriteCount,
            isFavorited: true,
            favorited: true,
          },
          reviewStats: listing.reviewStats ?? {
            totalReviews: 0,
            averageRating: listing?.averageRating ?? 0,
          },
        };
      })
      .filter(Boolean);
  }, [favorites]);

  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer className="py-8">
        <PageHeader
          title={t('favorites', 'Favoriler')}
          actions={
            activeTab === FAVORITES_PAGE_TABS.LISTS && (
              <Button onClick={() => setShowCreateListModal(true)}>
                <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                {t('new_list', 'Yeni Liste')}
              </Button>
            )
          }
        />
        <Tabs
          variant="segmented"
          className="mb-8 mt-6"
          ariaLabel={t('favorites', 'Favoriler')}
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: FAVORITES_PAGE_TABS.FAVORITES,
              label: t('saved', 'Kaydedilenler'),
              count: pagination.totalElements,
              hideZeroCount: true,
            },
            {
              key: FAVORITES_PAGE_TABS.LISTS,
              label: t('lists', 'Listeler'),
              count: myLists.length,
              hideZeroCount: true,
            },
          ]}
        />

        {activeTab === FAVORITES_PAGE_TABS.FAVORITES &&
          (isLoading ? (
            <ListingGrid listings={[]} isLoading />
          ) : error ? (
            <ErrorState
              title={t('favorites_load_failed', 'Favoriler yüklenemedi')}
              description={String(error)}
              onRetry={fetchFavorites}
            />
          ) : favoritedListings.length === 0 ? (
            <EmptyState
              icon={Heart}
              titleAs="h2"
              title={t('no_saved_listings_yet', 'Henüz kaydedilmiş ilan yok')}
              description={t(
                'tap_the_heart_on_a_listing_to_save_it_he',
                'Hızlı erişim için bir ilandaki kalp simgesine dokunarak onu buraya kaydet.',
              )}
              primaryAction={{
                label: t('browse_listings', 'İlanlara Gözat'),
                onClick: () => navigate(ROUTES.LISTINGS),
              }}
            />
          ) : (
            <>
              <ListingGrid listings={favoritedListings} isLoading={false} />
              <Pagination
                page={pagination.number}
                totalPages={pagination.totalPages}
                onPageChange={loadPage}
                className="mt-10"
              />
            </>
          ))}

        {activeTab === FAVORITES_PAGE_TABS.LISTS &&
          (listsLoading ? (
            <SkeletonGrid count={5} columns={LISTING_ROW_COLUMNS} gap={LISTING_GRID_GAP} />
          ) : listsError ? (
            <ErrorState title={t('lists_load_failed', 'Listeler yüklenemedi')} onRetry={refetchLists} />
          ) : myLists.length === 0 ? (
            <EmptyState
              icon={List}
              titleAs="h2"
              title={t('no_lists_yet', 'Henüz liste yok')}
              description={t(
                'create_a_list_to_group_favorites_by_them',
                'Favorilerini temaya, bütçeye veya istediğin başka bir şeye göre gruplandırmak için liste oluştur.',
              )}
              primaryAction={{
                label: t('create_your_first_list', 'İlk listeni oluştur'),
                onClick: () => setShowCreateListModal(true),
              }}
            />
          ) : (
            <div className={`grid ${LISTING_ROW_COLUMNS} ${LISTING_GRID_GAP}`}>
              {myLists.map((list) => (
                <FavoriteListCard key={list.id} list={list} />
              ))}
            </div>
          ))}

        <FavoriteListModal isOpen={showCreateListModal} onClose={() => setShowCreateListModal(false)} />
      </PageContainer>
    </div>
  );
};

export default FavoritesPage;
