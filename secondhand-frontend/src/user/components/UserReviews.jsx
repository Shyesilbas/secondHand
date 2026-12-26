import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Loader2, Star } from 'lucide-react';
import Alert from '../../common/components/ui/Alert.jsx';
import EmptyState from '../../common/components/ui/EmptyState.jsx';
import { SelectPill } from '../../common/components/ui/PillControls.jsx';
import Pagination from '../../common/components/ui/Pagination.jsx';
import { SkeletonList } from '../../common/components/ui/Skeleton.jsx';
import ReviewCard from '../../reviews/components/ReviewCard.jsx';
import AuraSummary from '../../common/components/AuraSummary.jsx';
import { reviewService } from '../../reviews/services/reviewService.js';
import { REVIEW_LIMITS } from '../../reviews/reviewConstants.js';
import { ROUTES } from '../../common/constants/routes.js';
import { reviewListingGroupKey } from '../../reviews/utils/reviewListingGrouping.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { MINUTE_MS } from '../../common/constants/time.js';
import { formatNumber } from '../../common/utils/locale.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

const BREAKDOWN = [
  { key: 'fiveStarReviews', stars: 5 },
  { key: 'fourStarReviews', stars: 4 },
  { key: 'threeStarReviews', stars: 3 },
  { key: 'twoStarReviews', stars: 2 },
  { key: 'oneStarReviews', stars: 1 },
];

const ALL_LISTINGS = 'all';
const FETCH_PAGE_SIZE = 100;

const StarBreakdown = ({ stats, total }) => {
  const { t } = useTranslation();
  return (
    <ul className="mt-5 space-y-2" aria-label={t('rating_mix', 'Değerlendirme Dağılımı')}>
      {BREAKDOWN.map(({ key, stars }) => {
        const count = Number(stats[key]) || 0;
        return (
          <li key={key} className="flex items-center gap-3 text-sm tabular-nums">
            <span className="w-3 font-semibold text-text-primary">{stars}</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary-200" aria-hidden>
              <span
                className="block h-full rounded-full bg-text-secondary"
                style={{ width: `${(count / total) * 100}%` }}
              />
            </span>
            <span className="w-8 text-right text-text-tertiary">{count}</span>
          </li>
        );
      })}
    </ul>
  );
};

const NO_REVIEWS = [];

const UserReviews = ({
  profileUserId,
  receivedReviews,
  receivedReviewsLoading,
  receivedReviewsFetching = false,
  receivedReviewsError,
  pagination,
  loadPage,
  reviewStats,
  isOwnProfile = false,
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const totalReviewsStat = Number(reviewStats?.totalReviews) || 0;
  const avgRaw = Number(reviewStats?.averageRating);
  const averageRating = Number.isFinite(avgRaw) ? avgRaw : 0;

  const [listingFilter, setListingFilter] = useState(ALL_LISTINGS);
  const [filterPage, setFilterPage] = useState(0);

  const page = pagination?.number ?? 0;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  const initialListLoading = receivedReviewsLoading && receivedReviews.length === 0;
  const pagingLoading = Boolean(receivedReviewsFetching && receivedReviews.length > 0);
  const filterActive = listingFilter !== ALL_LISTINGS;

  // The listing filter needs every received review; pages are merged into one cached list.
  const {
    data: indexReviews = NO_REVIEWS,
    isFetching: indexFetching,
    error: indexError,
  } = useQuery({
    queryKey: QUERY_KEYS.reviews.receivedAll(profileUserId),
    queryFn: async () => {
      const merged = new Map();
      for (let p = 0, totalPagesRemote = 1; p < totalPagesRemote && p < 60; p += 1) {
        const res = await reviewService.getReviewsReceivedByUser(profileUserId, p, FETCH_PAGE_SIZE);
        const content = Array.isArray(res?.content) ? res.content : [];
        content.forEach((r) => merged.set(r.id, r));
        if (content.length === 0) break;
        totalPagesRemote = Math.max(1, Number(res?.totalPages) || 1);
      }
      return [...merged.values()];
    },
    enabled: !!profileUserId && totalReviewsStat > 0,
    staleTime: MINUTE_MS,
  });

  const indexLoadError = indexError
    ? getErrorMessage(indexError, t('reviews_load_failed', 'Değerlendirmeler yüklenemedi'))
    : null;

  const listingOptions = useMemo(() => {
    const map = new Map();
    for (const r of indexReviews) {
      const key = reviewListingGroupKey(r);
      const cur = map.get(key);
      if (!cur) {
        map.set(key, {
          key,
          title: r.listingTitle || t('untitled_listing', 'İsimsiz İlan'),
          listingNo: r.listingNo ?? null,
          count: 1,
        });
      } else {
        cur.count += 1;
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count || String(a.title).localeCompare(String(b.title)));
  }, [indexReviews, t]);

  const filteredAll = useMemo(() => {
    if (!filterActive) return [];
    return indexReviews.filter((r) => reviewListingGroupKey(r) === listingFilter);
  }, [indexReviews, filterActive, listingFilter]);

  const clientPerPage = Math.min(50, Math.max(5, Number(pagination?.size) || 10));
  const filterTotalPages = filteredAll.length > 0 ? Math.max(1, Math.ceil(filteredAll.length / clientPerPage)) : 1;

  useEffect(() => {
    setFilterPage(0);
  }, [listingFilter, clientPerPage]);

  const displayReviews = useMemo(() => {
    if (!filterActive) return receivedReviews;
    return filteredAll.slice(filterPage * clientPerPage, (filterPage + 1) * clientPerPage);
  }, [filterActive, receivedReviews, filteredAll, filterPage, clientPerPage]);

  return (
    <div className="flex min-w-0 flex-col gap-10 lg:flex-row lg:items-start lg:gap-20">
      {totalReviewsStat > 0 && (
        <aside className="lg:w-72 lg:shrink-0">
          <p className="text-4xl font-bold tabular-nums tracking-tight text-text-primary">
            {formatNumber(averageRating, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
            <span className="text-base font-medium tracking-normal text-text-tertiary">
              {' '}
              / {REVIEW_LIMITS.MAX_RATING}
            </span>
          </p>
          <p className="mt-1 text-sm text-text-tertiary">
            {t('reviews_average_of', {
              defaultValue: '{{total}} değerlendirmenin ortalaması',
              total: formatNumber(totalReviewsStat),
            })}
          </p>
          <StarBreakdown stats={reviewStats} total={totalReviewsStat} />
          <div className="mt-7 border-t border-border-light pt-6">
            <AuraSummary type="user" id={profileUserId} title={t('aura_review_summary_title', 'Aura’nın özeti')} />
          </div>
        </aside>
      )}

      <section className="min-w-0 flex-1 space-y-2">
        {receivedReviews.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold tracking-tight text-text-primary">
              {t('reviews_from_buyers', 'Alıcıların yazdıkları')}
            </h2>
            {listingOptions.length > 1 && (
              <span className="inline-flex min-w-0 max-w-full items-center gap-2">
                {indexFetching && (
                  <Loader2
                    className="h-4 w-4 shrink-0 animate-spin text-text-tertiary motion-reduce:animate-none"
                    aria-hidden
                    strokeWidth={1.5}
                  />
                )}
                <SelectPill
                  label={t('listing_filter_chips', 'İlana göre süz')}
                  value={listingFilter}
                  onChange={setListingFilter}
                  className="min-w-0 max-w-64 !shrink"
                >
                  <option value={ALL_LISTINGS}>
                    {t('all_listings', 'Tüm ilanlar')} ({totalReviewsStat})
                  </option>
                  {listingOptions.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.title} ({opt.count})
                    </option>
                  ))}
                </SelectPill>
              </span>
            )}
          </div>
        )}
        {indexLoadError ? (
          <p className="text-sm text-status-warning-text">
            {t('listing_filter_incomplete', 'İlan filtresi eksik:')} {indexLoadError}
          </p>
        ) : null}

        <div className="relative" aria-busy={initialListLoading}>
          {initialListLoading ? (
            <SkeletonList />
          ) : receivedReviewsError ? (
            <Alert
              type="error"
              message={`${t('couldn_t_load_reviews', 'Değerlendirmeler yüklenemedi')}: ${receivedReviewsError}`}
            />
          ) : receivedReviews.length === 0 && !filterActive ? (
            <EmptyState
              icon={Star}
              title={t('no_reviews_received_yet', 'Henüz değerlendirme alınmadı')}
              description={
                isOwnProfile
                  ? t(
                      'no_reviews_own_desc',
                      'Alıcılar siparişleri tamamlayıp geri bildirim bıraktığında değerlendirmeler burada görünecektir.',
                    )
                  : t('no_reviews_public_desc', 'Bu üye henüz herkese açık bir değerlendirme almadı.')
              }
              primaryAction={
                isOwnProfile
                  ? { label: t('go_to_my_listings', 'İlanlarıma git'), onClick: () => navigate(ROUTES.MY_LISTINGS) }
                  : null
              }
            />
          ) : (
            <>
              <ul
                className={`divide-y divide-border-light ${!filterActive && pagingLoading ? 'opacity-50 transition-opacity duration-150' : ''}`}
              >
                {displayReviews.length === 0 && filterActive ? (
                  <li>
                    <EmptyState
                      size="compact"
                      icon={Star}
                      title={t(
                        'no_reviews_matched_this_listing_try_relo',
                        'Bu ilanla eşleşen değerlendirme yok — profil sekmesini yeniden yüklemeyi deneyin veya başka bir ilan etiketi seçin.',
                      )}
                    />
                  </li>
                ) : (
                  displayReviews.map((review) => (
                    <li key={review.id}>
                      <ReviewCard review={review} showListing />
                    </li>
                  ))
                )}
              </ul>

              {!filterActive && pagination && pagination.totalPages > 1 ? (
                <div className="mt-6">
                  <Pagination page={page} totalPages={totalPages} onPageChange={loadPage} />
                </div>
              ) : null}

              {filterActive && filteredAll.length > 0 && filterTotalPages > 1 ? (
                <div className="mt-6">
                  <Pagination page={filterPage} totalPages={filterTotalPages} onPageChange={setFilterPage} />
                </div>
              ) : null}
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default UserReviews;
