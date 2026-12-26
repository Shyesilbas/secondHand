import { useState } from 'react';
import { useRestrictionFlags } from '../../complaint/hooks/useComplaints.js';
import { useTranslation } from 'react-i18next';
import { Check, ChevronRight, MapPin, Share2, ShieldCheck } from 'lucide-react';
import Button from '../../common/components/ui/Button.jsx';
import Badge from '../../common/components/ui/Badge.jsx';
import FavoriteButton from '../../favorites/components/FavoriteButton.jsx';
import AddToListButton from '../../favoritelist/components/AddToListButton.jsx';
import CompareButton from '../../comparison/components/CompareButton.jsx';
import ContactSellerButton from '../../chat/components/ContactSellerButton.jsx';
import ComplaintButton from '../../complaint/components/ComplaintButton.jsx';
import ListingCardActions from './ListingCardActions.jsx';
import SafeMeetupModal from './SafeMeetupModal.jsx';
import { formatCurrency, formatShortDate } from '../../common/formatters.js';
import { activeLocale } from '../../common/utils/locale.js';

// Secondary actions sit next to the price as borderless icon buttons; the CTAs below carry the only edges.
const ICON_BUTTON =
  'flex h-10 w-10 items-center justify-center rounded text-text-secondary transition-colors duration-150 hover:bg-background-secondary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus';

const OwnerStat = ({ label, value }) => (
  <div className="px-3 py-2 text-center">
    <p className="text-lg font-semibold tabular-nums text-text-primary">{value}</p>
    <p className="text-xs text-text-tertiary">{label}</p>
  </div>
);

// Right-hand purchase panel: identity, price, stock and the single primary action of the page.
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
  onChanged
}) => {
  const { t } = useTranslation();
  const dateLocale = activeLocale();
  const { canMakeOffers, canCheckout, canSendMessages } = useRestrictionFlags();
  const [isSafetyOpen, setIsSafetyOpen] = useState(false);
  const viewCount = listing.viewCount ?? listing.viewStats?.totalViews ?? 0;

  const purchaseNote = !canCheckout && !canMakeOffers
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

  return (
    <section className="rounded-md border border-border-light bg-background-primary p-5 shadow-sm" aria-label={t('listing_summary', 'İlan özeti')}>
      <h1 className="text-xl font-semibold leading-snug text-text-primary sm:text-2xl">{listing.title}</h1>

      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-tertiary">
        <span className="inline-flex min-w-0 items-center gap-1">
          <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
          <span className="truncate">{locationLabel}</span>
        </span>
        <span aria-hidden>·</span>
        <span className="tabular-nums">{formatShortDate(listing.createdAt, dateLocale)}</span>
        {listing.listingNo && (
          <>
            <span aria-hidden>·</span>
            <span className="tabular-nums">#{listing.listingNo}</span>
          </>
        )}
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-border-light pt-5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-3xl font-semibold tabular-nums tracking-tight text-text-price">
            {formatCurrency(price.display, listing.currency)}
          </span>
          {price.hasCampaign && (
            <span className="text-base tabular-nums text-text-tertiary line-through">
              {formatCurrency(listing.price, listing.currency)}
            </span>
          )}
          {price.hasCampaign && (
            <Badge variant="error">
              {listing.campaignName || t('discount', '% İndirim')}
              {price.discount ? ` −%${price.discount}` : ''}
            </Badge>
          )}
        </div>
        <div className="-mr-2 flex shrink-0 items-center">
          {!isOwner && (
            <FavoriteButton listingId={listing.id} listing={listing} size="sm" showCount={false} className={ICON_BUTTON} />
          )}
          {!isOwner && (
            <AddToListButton listingId={listing.id} listingTitle={listing.title} size="md" className={ICON_BUTTON} />
          )}
          {!isOwner && <CompareButton listing={listing} variant="ghost" />}
          <button
            type="button"
            onClick={onShare}
            className={ICON_BUTTON}
            aria-label={copiedLink ? t('link_copied', 'Bağlantı kopyalandı') : t('share', 'Paylaş')}
            title={copiedLink ? t('link_copied', 'Bağlantı kopyalandı') : t('share', 'Paylaş')}
          >
            {copiedLink ? (
              <Check className="h-4 w-4 text-status-success" strokeWidth={1.5} aria-hidden />
            ) : (
              <Share2 className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            )}
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={onShowInsights}
        className="mt-1 rounded text-sm text-text-link transition-colors duration-150 hover:text-text-linkHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        {t('price_history_and_currency', 'Fiyat geçmişi ve döviz karşılığı')}
      </button>

      {(stock || socialProof.length > 0) && (
        <ul className="mt-3 space-y-1 text-sm text-text-secondary">
          {stock && (
            <li className="flex items-center gap-2 tabular-nums">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${stock.dot}`} aria-hidden />
              {stock.label}
            </li>
          )}
          {socialProof.map(line => (
            <li key={line} className="flex items-center gap-2 tabular-nums">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-text-muted" aria-hidden />
              {line}
            </li>
          ))}
        </ul>
      )}

      {isOwner ? (
        <div className="mt-5 space-y-3">
          <div className="grid grid-cols-3 divide-x divide-border-light border-y border-border-light">
            <OwnerStat label={t('views', 'görüntülenme')} value={viewCount} />
            <OwnerStat label={t('favorites', 'Favoriler')} value={favoriteCount} />
            <OwnerStat label={t('in_carts', 'Sepette')} value={cartReservations} />
          </div>
          <ListingCardActions listing={listing} onChanged={onChanged} variant="button" />
        </div>
      ) : (
        <div className="mt-5 space-y-2">
          {canPurchase ? (
            <>
              <Button className="w-full" onClick={cart.onClick} disabled={cart.isAdding || !canCheckout}>
                {cart.isInCart && !cart.isAdding && <Check className="h-4 w-4" strokeWidth={1.5} aria-hidden />}
                <span>
                  {cart.isAdding
                    ? t('adding_to_cart', 'Ekleniyor...')
                    : cart.isInCart
                      ? t('go_to_cart', 'Sepette, sepete git')
                      : t('add_to_cart', 'Sepete Ekle')}
                </span>
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={onMakeOffer} disabled={!canMakeOffers}>
                  {t('make_an_offer', 'Teklif Ver')}
                </Button>
                <ContactSellerButton listing={listing} variant="secondary" label={t('send_message', 'Mesaj gönder')} />
              </div>
            </>
          ) : (
            <ContactSellerButton listing={listing} variant="primary" className="w-full" />
          )}
          {disabledNotes.map(note => <p key={note} className="text-sm text-status-warning-text">{note}</p>)}
        </div>
      )}

      {canPurchase && (
        <div className="mt-5 flex items-start gap-2.5 border-t border-border-light pt-4 text-sm text-text-secondary">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-status-success" strokeWidth={1.5} aria-hidden />
          <p className="min-w-0">
            {t('escrow_short_note', 'Ödemen, ürünü teslim alıp onaylayana kadar güvencede tutulur.')}{' '}
            <button
              type="button"
              onClick={() => setIsSafetyOpen(true)}
              className="inline-flex items-center font-medium text-text-primary hover:underline"
            >
              {t('how_it_works', 'Nasıl çalışır')}
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            </button>
          </p>
        </div>
      )}

      {!isOwner && (listing.sellerId || listing.userId) && (
        <div className="mt-4 flex justify-end">
          <ComplaintButton
            targetUserId={listing.sellerId || listing.userId}
            targetUserName={listing.sellerName || ''}
            listingId={listing.id}
            listingTitle={listing.title}
          />
        </div>
      )}

      <SafeMeetupModal isOpen={isSafetyOpen} onClose={() => setIsSafetyOpen(false)} />
    </section>
  );
};

export default ListingBuyBox;
