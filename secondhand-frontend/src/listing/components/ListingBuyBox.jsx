import { Fragment, useState } from 'react';
import { useRestrictionFlags } from '../../complaint/hooks/useComplaints.js';
import { useTranslation } from 'react-i18next';
import { Check, Share2, ShieldCheck } from 'lucide-react';
import Button from '../../common/components/ui/Button.jsx';
import FavoriteButton from '../../favorites/components/FavoriteButton.jsx';
import AddToListButton from '../../favoritelist/components/AddToListButton.jsx';
import CompareButton from '../../comparison/components/CompareButton.jsx';
import ContactSellerButton from '../../chat/components/ContactSellerButton.jsx';
import ComplaintButton from '../../complaint/components/ComplaintButton.jsx';
import ListingCardActions from './ListingCardActions.jsx';
import SafeMeetupModal from './SafeMeetupModal.jsx';
import { formatListingPrice, formatShortDate } from '../../common/formatters.js';
import { activeLocale } from '../../common/utils/locale.js';

// Secondary actions are one row of round buttons under the main ones.
const ICON_BUTTON =
  'flex h-11 w-11 items-center justify-center rounded-full bg-background-tertiary text-text-primary transition-colors duration-150 hover:bg-secondary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus';

const OwnerStat = ({ label, value }) => (
  <div className="px-3 py-2 text-center">
    <p className="text-lg font-semibold tabular-nums text-text-primary">{value}</p>
    <p className="text-xs text-text-tertiary">{label}</p>
  </div>
);

// Purchase column beside the photo, without a box: identity, price, stock and the single primary action of the page.
// Owners see listing stats and management actions in the same place instead of buy actions.
const ListingBuyBox = ({
  listing,
  locationLabel,
  price,
  isOwner,
  canPurchase,
  stock,
  socialProof,
  favoriteCount,
  cartReservations,
  cart,
  onMakeOffer,
  onShowInsights,
  onShare,
  copiedLink,
  onChanged,
}) => {
  const { t } = useTranslation();
  const dateLocale = activeLocale();
  const { canMakeOffers, canCheckout, canSendMessages } = useRestrictionFlags();
  const [isSafetyOpen, setIsSafetyOpen] = useState(false);
  const viewCount = listing.viewCount ?? listing.viewStats?.totalViews ?? 0;

  const purchaseNote =
    !canCheckout && !canMakeOffers
      ? t('restricted_buy_and_offer', 'Hesabındaki kısıtlama nedeniyle satın alma yapamaz ve teklif veremezsin.')
      : !canCheckout
        ? t('restricted_buy', 'Hesabındaki kısıtlama nedeniyle satın alma yapamazsın.')
        : !canMakeOffers
          ? t('restricted_offer', 'Hesabındaki kısıtlama nedeniyle teklif veremezsin.')
          : null;
  const messageNote = !canSendMessages
    ? t('restricted_message', 'Hesabındaki kısıtlama nedeniyle mesaj gönderemezsin.')
    : listing.canSendMessage === false
      ? t('listing_messages_off', 'Satıcı bu ilan için mesajları kapattı.')
      : null;
  // A disabled button does not explain itself, least of all on touch.
  const disabledNotes = [canPurchase && purchaseNote, messageNote].filter(Boolean);

  const facts = [
    stock && {
      label: stock.label,
      className: stock.isUrgent ? 'font-semibold text-status-warning-text' : 'font-semibold text-text-primary',
    },
    price.hasCampaign && listing.campaignName && { label: listing.campaignName, className: '' },
    ...socialProof.map((label) => ({ label, className: '' })),
  ].filter(Boolean);

  return (
    <section className="space-y-6" aria-label={t('listing_summary', 'İlan özeti')}>
      <div>
        <h1 className="break-words text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">{listing.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-tertiary">
          <span className="min-w-0 truncate">{locationLabel}</span>
          <span aria-hidden>·</span>
          <span className="tabular-nums">{formatShortDate(listing.createdAt, dateLocale)}</span>
          {listing.listingNo && (
            <>
              <span aria-hidden>·</span>
              <span className="tabular-nums">#{listing.listingNo}</span>
            </>
          )}
        </p>
      </div>

      <div>
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-3xl font-bold tabular-nums tracking-tight text-text-price">
            {formatListingPrice(price.display, listing.currency)}
          </span>
          {price.hasCampaign && (
            <span className="text-lg tabular-nums text-text-tertiary line-through">
              {formatListingPrice(listing.price, listing.currency)}
            </span>
          )}
          {price.hasCampaign && price.discount > 0 && (
            <span className="text-base font-bold tabular-nums text-status-error-text">
              {t('card_discount', { defaultValue: '%{{percent}} indirim', percent: price.discount })}
            </span>
          )}
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm tabular-nums text-text-tertiary">
          {facts.map((fact) => (
            <Fragment key={fact.label}>
              <span className={fact.className}>{fact.label}</span>
              <span aria-hidden>·</span>
            </Fragment>
          ))}
          <button
            type="button"
            onClick={onShowInsights}
            className="rounded font-semibold text-text-link transition-colors duration-150 hover:text-text-linkHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            {t('price_history_and_currency', 'Fiyat geçmişi ve döviz karşılığı')}
          </button>
        </p>
      </div>

      {isOwner ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 divide-x divide-border-light border-y border-border-light">
            <OwnerStat label={t('views', 'görüntülenme')} value={viewCount} />
            <OwnerStat label={t('favorites', 'Favoriler')} value={favoriteCount} />
            <OwnerStat label={t('in_carts', 'Sepette')} value={cartReservations} />
          </div>
          <ListingCardActions listing={listing} onChanged={onChanged} variant="button" />
        </div>
      ) : (
        <div className="space-y-3">
          {canPurchase ? (
            <>
              <Button size="xl" className="w-full" onClick={cart.onClick} disabled={cart.isAdding || !canCheckout}>
                {cart.isInCart && !cart.isAdding && <Check className="h-5 w-5" strokeWidth={1.5} aria-hidden />}
                <span>
                  {cart.isAdding
                    ? t('adding_to_cart', 'Ekleniyor...')
                    : cart.isInCart
                      ? t('go_to_cart', 'Sepette, sepete git')
                      : t('add_to_cart', 'Sepete Ekle')}
                </span>
              </Button>
              <div className="grid grid-cols-2 gap-3">
                <Button variant="soft" size="lg" className="!px-3" onClick={onMakeOffer} disabled={!canMakeOffers}>
                  {t('make_an_offer', 'Teklif Ver')}
                </Button>
                <ContactSellerButton
                  listing={listing}
                  variant="soft"
                  size="lg"
                  className="!px-3"
                  label={t('send_message', 'Mesaj gönder')}
                />
              </div>
            </>
          ) : (
            <ContactSellerButton listing={listing} variant="primary" size="xl" className="w-full" />
          )}
          {disabledNotes.map((note) => (
            <p key={note} className="text-sm text-status-warning-text">
              {note}
            </p>
          ))}
        </div>
      )}

      {canPurchase && (
        <div className="flex items-start gap-3 text-sm text-text-secondary">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent-teal" strokeWidth={1.5} aria-hidden />
          <p className="min-w-0">
            {t('escrow_short_note', 'Ödemen, ürünü teslim alıp onaylayana kadar güvencede tutulur.')}{' '}
            <button
              type="button"
              onClick={() => setIsSafetyOpen(true)}
              className="rounded font-semibold text-text-link hover:text-text-linkHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              {t('how_it_works', 'Nasıl çalışır')}
            </button>
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        {!isOwner && (
          <>
            <FavoriteButton listingId={listing.id} listing={listing} showCount={false} className={ICON_BUTTON} />
            <AddToListButton listingId={listing.id} listingTitle={listing.title} size="lg" className={ICON_BUTTON} />
            <CompareButton listing={listing} variant="soft" />
          </>
        )}
        <button
          type="button"
          onClick={onShare}
          className={ICON_BUTTON}
          aria-label={copiedLink ? t('link_copied', 'Bağlantı kopyalandı') : t('share', 'Paylaş')}
          title={copiedLink ? t('link_copied', 'Bağlantı kopyalandı') : t('share', 'Paylaş')}
        >
          {copiedLink ? (
            <Check className="h-5 w-5 text-status-success" strokeWidth={1.5} aria-hidden />
          ) : (
            <Share2 className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          )}
        </button>
        {!isOwner && (listing.sellerId || listing.userId) && (
          <ComplaintButton
            targetUserId={listing.sellerId || listing.userId}
            targetUserName={listing.sellerName || ''}
            listingId={listing.id}
            listingTitle={listing.title}
            className="ml-auto"
          />
        )}
      </div>

      <SafeMeetupModal isOpen={isSafetyOpen} onClose={() => setIsSafetyOpen(false)} />
    </section>
  );
};

export default ListingBuyBox;
