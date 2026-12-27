import { useTranslation } from 'react-i18next';
import { Image as ImageIcon } from 'lucide-react';
import { fitCloudinaryUrl } from '../../common/utils/imageOptimizer.js';
import ListingCardActions from '../../listing/components/ListingCardActions.jsx';
import { formatPaymentAmount } from '../utils/formatPaymentAmount.js';

/** Radio list of drafts; the fee of the selected one is paid in `PaymentPanel`. */
const DraftListingsList = ({ listings = [], selectedListing, onSelectListing, onListingChanged }) => {
  const { t } = useTranslation();

  return (
    <section className="lg:col-span-7">
      <h2 className="text-xl font-semibold tracking-tight text-text-primary">
        {t('draft_listings')} <span className="font-normal tabular-nums text-text-tertiary">{listings.length}</span>
      </h2>

      <ul className="mt-4 space-y-3">
        {listings.map((listing) => {
          const isSelected = selectedListing?.id === listing.id;
          return (
            <li
              key={listing.id}
              className={`flex items-center gap-3 rounded-lg border bg-background-primary pr-3 transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-border-focus ${
                isSelected ? 'border-accent-teal ring-1 ring-accent-teal' : 'border-border-light hover:border-border'
              }`}
            >
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 p-3">
                <input
                  type="radio"
                  name="draft-listing"
                  checked={isSelected}
                  onChange={() => onSelectListing(listing)}
                  className="sr-only"
                />
                <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded bg-secondary-200 text-text-muted">
                  {listing.imageUrl ? (
                    <img
                      src={fitCloudinaryUrl(listing.imageUrl, { width: 200, height: 200 })}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <ImageIcon className="h-6 w-6" strokeWidth={1.5} aria-hidden />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-base font-semibold text-text-primary">{listing.title}</span>
                  <span className="mt-0.5 block text-sm tabular-nums text-text-secondary">
                    {[formatPaymentAmount(listing.price, listing.currency), listing.city].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </label>
              <ListingCardActions listing={listing} onChanged={onListingChanged} />
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default DraftListingsList;
