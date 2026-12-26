import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Tag } from 'lucide-react';
import { ROUTES } from '../../common/constants/routes.js';
import { fitCloudinaryUrl } from '../../common/utils/imageOptimizer.js';
import { formatListingPrice } from '../../common/formatters.js';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus';

const Photo = ({ url, className }) => (
  <span className={`flex shrink-0 items-center justify-center overflow-hidden bg-secondary-200 ${className}`}>
    {url ? (
      <img
        src={fitCloudinaryUrl(url, { width: 480, height: 480 })}
        alt=""
        loading="lazy"
        className="h-full w-full object-contain"
      />
    ) : (
      <Tag className="h-5 w-5 text-text-muted" strokeWidth={1.5} aria-hidden />
    )}
  </span>
);

/** Listings the assistant refers to: photo tiles on the chat page (`tiles`), plain rows in the narrow widget. */
export default function AuraSuggestedListingChips({ listings, tiles = false }) {
  const { t } = useTranslation();
  const rows = (Array.isArray(listings) ? listings : []).filter((l) => l?.id);
  if (rows.length === 0) return null;

  return (
    <ul
      aria-label={t('related_listings_found', 'İlgili ilanlar')}
      className={tiles ? 'grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3' : 'mt-3 divide-y divide-border-light'}
    >
      {rows.map((l) => {
        const location = [l.district, l.city].filter(Boolean).join(', ');
        // The API sends the amount as plain text ("38500.00"), which the formatter would read as Turkish digits.
        const price = l.price != null ? formatListingPrice(Number(l.price), l.currency || 'TRY') : null;
        const title = l.title || t('listing', 'İlan');
        return (
          <li key={l.id} className="min-w-0">
            {tiles ? (
              <Link to={ROUTES.LISTING_DETAIL(l.id)} className={`group block rounded-lg ${FOCUS}`}>
                <Photo url={l.imageUrl} className="aspect-square w-full rounded-lg" />
                {price && (
                  <span className="mt-2.5 block text-base font-bold tabular-nums text-text-primary">{price}</span>
                )}
                <span className="line-clamp-2 text-sm text-text-primary group-hover:underline">{title}</span>
                {location && <span className="block truncate text-sm text-text-tertiary">{location}</span>}
              </Link>
            ) : (
              <Link
                to={ROUTES.LISTING_DETAIL(l.id)}
                className={`group flex items-center gap-3 rounded py-2.5 ${FOCUS}`}
              >
                <Photo url={l.imageUrl} className="h-14 w-14 rounded" />
                <span className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-sm font-medium text-text-primary group-hover:underline">
                    {title}
                  </span>
                  {location && <span className="block truncate text-sm text-text-tertiary">{location}</span>}
                </span>
                {price && (
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-text-primary">{price}</span>
                )}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
