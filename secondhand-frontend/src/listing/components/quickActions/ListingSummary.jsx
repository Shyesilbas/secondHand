import { useTranslation } from 'react-i18next';
import { Package, Sparkles } from 'lucide-react';
import { formatCurrency } from '../../../common/formatters.js';
import { fitCloudinaryUrl } from '../../../common/utils/imageOptimizer.js';
import { LISTING_STATUS_META, listingStatusLabel } from '../../types/index.js';

/** Photo, title, status and saved price of the listing being managed. */
const ListingSummary = ({ listing, price, currency, listingInShowcase }) => {
  const { t } = useTranslation();
  const imageUrl = listing.imageUrl || listing.imageUrls?.[0];
  return (
    <div className="flex items-center gap-4">
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-secondary-200">
        {imageUrl ? (
          <img
            src={fitCloudinaryUrl(imageUrl, { width: 160, height: 160 })}
            alt=""
            className="h-full w-full object-contain"
          />
        ) : (
          <Package className="h-5 w-5 text-text-muted" strokeWidth={1.5} aria-hidden />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-base font-semibold text-text-primary">{listing.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-text-secondary">
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${LISTING_STATUS_META[listing.status]?.dot ?? 'bg-text-muted'}`}
            aria-hidden
          />
          <span>{listingStatusLabel(t, listing.status)}</span>
          {listing.listingNo && (
            <>
              <span className="text-text-muted" aria-hidden>
                ·
              </span>
              <span className="tabular-nums text-text-tertiary">#{listing.listingNo}</span>
            </>
          )}
          {listingInShowcase && (
            <>
              <span className="text-text-muted" aria-hidden>
                ·
              </span>
              <span className="inline-flex items-center gap-1 text-accent-teal-800">
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden />
                {t('featured', 'Öne Çıkan')}
              </span>
            </>
          )}
        </p>
        <p className="mt-1 text-xl font-bold tracking-tight tabular-nums text-text-price">
          {formatCurrency(price, currency)}
        </p>
      </div>
    </div>
  );
};

export default ListingSummary;
