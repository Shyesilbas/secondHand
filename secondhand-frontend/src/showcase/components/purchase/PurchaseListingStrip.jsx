import { useTranslation } from 'react-i18next';
import { Package } from 'lucide-react';

/** The listing the showcase is bought for. */
const PurchaseListingStrip = ({ listing, title, isExtension }) => {
  const { t } = useTranslation();
  const image = listing?.imageUrl || listing?.images?.[0] || null;
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-secondary-200">
          {image ? (
            <img src={image} alt="" className="h-full w-full object-contain" />
          ) : (
            <Package className="h-4 w-4 text-text-muted" strokeWidth={1.5} aria-hidden />
          )}
        </div>
        <div className="min-w-0">
          <span className="block text-sm text-text-tertiary">
            {isExtension
              ? t('listing_to_extend', 'Süresi Uzatılacak İlan')
              : t('listing_to_promote', 'Vitrine Çıkacak İlan')}
          </span>
          <p className="truncate text-base font-semibold text-text-primary">{title}</p>
        </div>
      </div>

      {listing?.listingNo && (
        <span className="shrink-0 text-sm tabular-nums text-text-tertiary">#{listing.listingNo}</span>
      )}
    </div>
  );
};

export default PurchaseListingStrip;
