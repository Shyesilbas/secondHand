import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import ErrorState from '../../common/components/ui/ErrorState.jsx';
import IconButton from '../../common/components/ui/IconButton.jsx';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import { useShowcaseQueries } from '../../showcase/hooks/queries.js';
import { useAutoCarousel } from '../hooks/useAutoCarousel.js';
import FeaturedCard from './FeaturedCard.jsx';
import HomeSection from './HomeSection.jsx';
import { HOME_SHOWCASE_QUERY } from './homeLayout.js';

const TRACK = 'flex snap-x gap-4 overflow-x-auto sm:gap-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';
// One card and the edge of the next on phones, two on tablets, three on wide screens.
const ITEM = 'w-[88%] shrink-0 snap-start sm:w-[calc((100%-1.25rem)/2)] lg:w-[calc((100%-2.5rem)/3)]';

/** Newest active showcases in a low strip that moves by itself. Renders nothing when there are none. */
const FeaturedStrip = () => {
  const { t } = useTranslation();
  const { showcases, loading, error, refetch } = useShowcaseQueries(HOME_SHOWCASE_QUERY);
  const carousel = useAutoCarousel(showcases.length);

  if (!loading && !error && showcases.length === 0) return null;

  let content;
  if (loading) {
    content = (
      <div className="flex gap-4 overflow-hidden sm:gap-5">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className={`h-32 rounded-lg sm:h-36 ${ITEM}`} />
        ))}
      </div>
    );
  } else if (error) {
    content = (
      <ErrorState
        size="compact"
        title={t('home_showcase_load_failed', 'Vitrin ilanları yüklenemedi')}
        onRetry={refetch}
      />
    );
  } else {
    content = (
      <ul
        ref={carousel.trackRef}
        className={TRACK}
        onPointerDown={carousel.markTouched}
        onTouchMove={carousel.markTouched}
        onWheel={carousel.markTouched}
      >
        {showcases.map((showcase) => (
          <li key={showcase.id} className={ITEM}>
            <FeaturedCard listing={showcase.listing} />
          </li>
        ))}
      </ul>
    );
  }

  const controls = carousel.canScroll && (
    <div className="flex items-center">
      {carousel.autoPlays && (
        <IconButton
          icon={carousel.isPaused ? Play : Pause}
          label={
            carousel.isPaused
              ? t('carousel_play', 'Otomatik geçişi başlat')
              : t('carousel_pause', 'Otomatik geçişi durdur')
          }
          onClick={carousel.togglePaused}
        />
      )}
      <IconButton
        icon={ChevronLeft}
        label={t('previous', 'Önceki')}
        onClick={carousel.showPrevious}
        className="hidden sm:inline-flex"
      />
      <IconButton
        icon={ChevronRight}
        label={t('next', 'Sonraki')}
        onClick={carousel.showNext}
        className="hidden sm:inline-flex"
      />
    </div>
  );

  return (
    <div ref={carousel.rootRef}>
      <HomeSection
        title={t('featured_listings', 'Öne Çıkan İlanlar')}
        linkTo={ROUTES.SHOWCASES}
        linkLabel={t('see_all', 'Tümünü gör')}
        actions={controls}
      >
        {content}
      </HomeSection>
    </div>
  );
};

export default FeaturedStrip;
