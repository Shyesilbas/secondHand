import { useTranslation } from "react-i18next";
import { Link } from 'react-router-dom';
import { Tag } from 'lucide-react';
import { ROUTES } from '../../common/constants/routes.js';
import { formatCurrency } from '../../common/formatters.js';

/** Listings the assistant refers to, as plain rows under its message. */
export default function AuraSuggestedListingChips({ listings }) {
  const { t } = useTranslation();
  const rows = (Array.isArray(listings) ? listings : []).filter((l) => l?.id);
  if (rows.length === 0) return null;

  return (
    <div className="mt-3">
      <p className="text-sm font-medium text-text-tertiary">
        {t("related_listings_found", "İlgili ilanlar")} <span className="tabular-nums">({rows.length})</span>
      </p>
      <ul className="mt-1 divide-y divide-border-light">
        {rows.map((l) => {
          const location = [l.district, l.city].filter(Boolean).join(' / ');
          return (
            <li key={l.id}>
              <Link to={ROUTES.LISTING_DETAIL(l.id)} className="group flex items-center gap-3 rounded py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded bg-secondary-200">
                  {l.imageUrl
                    ? <img src={l.imageUrl} alt="" className="h-full w-full object-cover" />
                    : <Tag className="h-5 w-5 text-text-muted" strokeWidth={1.5} aria-hidden />}
                </span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-sm font-medium text-text-primary group-hover:underline">{l.title || t('listing', 'İlan')}</span>
                  {location && <span className="block truncate text-sm text-text-tertiary">{location}</span>}
                </span>
                {l.price != null && (
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-text-price">{formatCurrency(l.price, l.currency || 'TRY')}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
