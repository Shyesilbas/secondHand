import { useTranslation } from "react-i18next";
import ListingCardActions from '../../listing/components/ListingCardActions.jsx';
import { formatPaymentAmount } from '../utils/formatPaymentAmount.js';

/** Radio list of drafts; the fee of the selected one is paid in `PaymentPanel`. */
const DraftListingsList = ({ listings = [], selectedListing, onSelectListing, onListingChanged }) => {
  const { t } = useTranslation();

  return (
    <section className="lg:col-span-7">
      <h2 className="text-lg font-semibold text-text-primary">
        {t("draft_listings")} <span className="font-normal tabular-nums text-text-tertiary">{listings.length}</span>
      </h2>
      <p className="mt-0.5 text-sm text-text-secondary">{t("choose_a_listing_to_pay_the_listing_fee")}</p>

      <ul className="mt-4 space-y-3">
        {listings.map((listing) => {
          const isSelected = selectedListing?.id === listing.id;
          return (
            <li
              key={listing.id}
              className={`flex items-center gap-3 rounded-md border bg-background-primary pr-4 transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-border-focus ${
                isSelected ? 'border-accent-teal ring-1 ring-accent-teal' : 'border-border-light hover:border-border'
              }`}
            >
              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3.5 py-4 pl-4">
                <input
                  type="radio"
                  name="draft-listing"
                  checked={isSelected}
                  onChange={() => onSelectListing(listing)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-accent-teal focus:outline-none"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-medium text-text-primary">{listing.title}</span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-text-primary">
                      {formatPaymentAmount(listing.price, listing.currency)}
                    </span>
                  </span>
                  <span className="mt-1 block truncate text-sm text-text-tertiary">
                    {[listing.city, listing.description].filter(Boolean).join(' · ')}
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
