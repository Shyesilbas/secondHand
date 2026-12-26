import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ImageOff, X } from 'lucide-react';
import { useRecentlyViewed } from '../hooks/useRecentlyViewed.js';
import { formatListingPrice } from '../../common/formatters.js';
import { fitCloudinaryUrl } from '../../common/utils/imageOptimizer.js';
import { ROUTES } from '../../common/constants/routes.js';

// Horizontal strip of listings this browser opened recently (localStorage). Renders nothing when empty.
const RecentlyViewedSection = ({ currentListingId = null, className = '' }) => {
  const { t } = useTranslation();
  const { recentlyViewed, removeRecentlyViewed, clearRecentlyViewed } = useRecentlyViewed();
  const items = recentlyViewed.filter((item) => item.id !== currentListingId);

  if (items.length === 0) return null;

  return (
    <section className={className} aria-labelledby="recently-viewed-title">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 id="recently-viewed-title" className="text-xl font-semibold tracking-tight text-text-primary sm:text-xl">
          {t('recently_viewed_listings', 'Kaldığın yerden devam et')}
        </h2>
        <button
          type="button"
          onClick={clearRecentlyViewed}
          className="shrink-0 text-sm text-text-tertiary transition-colors duration-150 hover:text-text-primary"
        >
          {t('clear_history', 'Geçmişi Temizle')}
        </button>
      </div>

      <ul className="-mx-1 flex snap-x gap-5 overflow-x-auto px-1 pb-2">
        {items.map((item) => (
          <li key={item.id} className="group relative w-64 shrink-0 snap-start">
            <Link
              to={ROUTES.LISTING_DETAIL(item.id)}
              className="flex items-center gap-3 rounded-md pr-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-secondary-200">
                {item.coverImage ? (
                  <img
                    src={fitCloudinaryUrl(item.coverImage, { width: 200, height: 200 })}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <ImageOff className="h-5 w-5 text-text-muted" strokeWidth={1.5} aria-hidden />
                )}
              </span>
              <span className="min-w-0">
                <span className="block text-base font-bold tabular-nums text-text-price">
                  {formatListingPrice(item.price, item.currency)}
                </span>
                <span className="line-clamp-2 text-sm text-text-secondary">{item.title}</span>
              </span>
            </Link>
            {/* Hidden until hover or keyboard focus on pointer devices; always visible on touch. */}
            <button
              type="button"
              onClick={() => removeRecentlyViewed(item.id)}
              aria-label={t('remove_from_history', { defaultValue: '{{title}} geçmişten kaldır', title: item.title })}
              className="absolute right-0 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-text-tertiary transition duration-150 hover:bg-background-tertiary hover:text-text-primary focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
            >
              <X className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default RecentlyViewedSection;
