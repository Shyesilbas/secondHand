import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useState } from 'react';
import { Button, Modal } from '../../common/components/ui/index.js';
import { FieldError } from '../../common/components/forms/FormPrimitives.jsx';
import { inputError, inputNormal } from '../../common/components/forms/inputStyles.js';
import { offerService } from '../services/offerService.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { formatCurrency } from '../../common/formatters.js';
import { OFFER_DEFAULTS } from '../offerConstants.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

/** İki ondalık; input ve API ile uyumlu */
const roundMoney = (n) => {
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100) / 100;
};
const formatForPriceInput = (n) => {
  const r = roundMoney(n);
  if (r == null) return '';
  return String(r);
};
const MakeOfferModal = ({ isOpen, onClose, listing }) => {
  const { t } = useTranslation();
  const { showSuccess } = useNotification();
  const [quantity, setQuantity] = useState(OFFER_DEFAULTS.MIN_QUANTITY);
  const [totalPrice, setTotalPrice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [selectedPreset, setSelectedPreset] = useState(null);
  useEffect(() => {
    if (!isOpen) return;
    setQuantity(OFFER_DEFAULTS.MIN_QUANTITY);
    setTotalPrice('');
    setError(null);
    setSelectedPreset(null);
  }, [isOpen]);
  const listingTitle = listing?.title || t('listing', 'İlan');
  const currency = listing?.currency || OFFER_DEFAULTS.FALLBACK_CURRENCY;
  const stock = listing?.quantity != null ? Number(listing.quantity) : null;
  // Suggestions start from what the buyer would pay now; 5% off the list price can be above a campaign price.
  const currentPrice =
    listing?.campaignId && listing?.campaignPrice != null
      ? Math.min(Number(listing.campaignPrice), Number(listing.price))
      : listing?.price;
  const listingUnitPrice = currentPrice != null ? Number(currentPrice) : null;
  const qtyNum = useMemo(() => {
    const q = Number(quantity);
    return Number.isFinite(q) && q >= OFFER_DEFAULTS.MIN_QUANTITY ? q : OFFER_DEFAULTS.MIN_QUANTITY;
  }, [quantity]);
  const listTotal = useMemo(() => {
    if (listingUnitPrice == null || !Number.isFinite(listingUnitPrice) || listingUnitPrice <= 0) return null;
    return roundMoney(listingUnitPrice * qtyNum);
  }, [listingUnitPrice, qtyNum]);
  const recommendedOffers = useMemo(() => {
    if (listTotal == null || listTotal <= 0) return [];
    return [
      {
        key: 'pct5',
        discountPct: 5,
        title: t('offer_preset_title', { defaultValue: 'İlan fiyatından %{{pct}} düşük', pct: 5 }),
        hint: t('offer_preset_balanced', 'Dengeli'),
        amount: roundMoney(listTotal * 0.95),
      },
      {
        key: 'pct10',
        discountPct: 10,
        title: t('offer_preset_title', { defaultValue: 'İlan fiyatından %{{pct}} düşük', pct: 10 }),
        hint: t('offer_preset_firm', 'Daha iddialı'),
        amount: roundMoney(listTotal * 0.9),
      },
    ].filter((r) => r.amount != null && r.amount > 0);
  }, [listTotal, t]);
  const previewTotal = useMemo(() => {
    const n = Number(totalPrice);
    if (!Number.isFinite(n) || n <= 0) return null;
    return n;
  }, [totalPrice]);
  const applyPreset = (presetKey, amount) => {
    setSelectedPreset(presetKey);
    setTotalPrice(formatForPriceInput(amount));
    setError(null);
  };
  const handleTotalChange = (e) => {
    setSelectedPreset(null);
    setTotalPrice(e.target.value);
  };
  const handleQuantityChange = (e) => {
    setQuantity(e.target.value);
    setSelectedPreset(null);
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setError(null);
    const q = Number(quantity);
    const total = Number(totalPrice);
    if (!listing?.id) {
      setError(t('offer_msg_listing_not_found', 'İlan bulunamadı.'));
      return;
    }
    if (!Number.isFinite(q) || q < OFFER_DEFAULTS.MIN_QUANTITY) {
      setError(t('offer_msg_invalid_quantity', 'Adet en az 1 olmalıdır.'));
      return;
    }
    if (stock != null && q > stock) {
      setError(
        t('offer_msg_quantity_exceeds_stock', {
          defaultValue: 'En fazla {{count}} adet için teklif verebilirsin.',
          count: stock,
        }),
      );
      return;
    }
    if (!Number.isFinite(total) || total <= OFFER_DEFAULTS.MIN_TOTAL_PRICE_EXCLUSIVE) {
      setError(t('offer_msg_invalid_total_price', 'Toplam fiyat 0’dan büyük olmalıdır.'));
      return;
    }
    setIsSubmitting(true);
    try {
      await offerService.create({
        listingId: listing.id,
        quantity: q,
        totalPrice: total,
      });
      showSuccess(null, t('offer_msg_offer_sent', 'Teklifiniz gönderildi.'));
      onClose?.();
    } catch (err) {
      setError(getErrorMessage(err, t('offer_msg_send_failed', 'Teklif gönderilemedi.')));
    } finally {
      setIsSubmitting(false);
    }
  };
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('make_offer')}
      size="md"
      footer={
        <>
          <Button variant="soft" onClick={onClose} disabled={isSubmitting}>
            {t('cancel')}
          </Button>
          <Button type="submit" form="make-offer-form" disabled={isSubmitting}>
            {isSubmitting ? t('sending', 'Gönderiliyor...') : t('send_offer', 'Teklifi Gönder')}
          </Button>
        </>
      }
    >
      <p className="mb-5 line-clamp-2 text-base text-text-secondary">{listingTitle}</p>
      <form id="make-offer-form" onSubmit={handleSubmit} noValidate className="space-y-5">
        <div className={`grid grid-cols-1 gap-4 ${stock === 1 ? '' : 'sm:grid-cols-2'}`}>
          {stock !== 1 && (
            <div>
              <label htmlFor="offer-qty" className="mb-1.5 block text-sm font-semibold text-text-primary">
                {t('quantity')}
              </label>
              <input
                id="offer-qty"
                type="number"
                min={1}
                max={stock ?? undefined}
                value={quantity}
                onChange={handleQuantityChange}
                className={`${error ? inputError : inputNormal} tabular-nums`}
              />
            </div>
          )}
          <div>
            <label htmlFor="offer-total" className="mb-1.5 block text-sm font-semibold text-text-primary">
              {t('total_offer_price')}
            </label>
            <input
              id="offer-total"
              type="number"
              min={0}
              step="0.01"
              value={totalPrice}
              onChange={handleTotalChange}
              placeholder={t('enter_amount')}
              className={`${error ? inputError : inputNormal} tabular-nums`}
            />
          </div>
        </div>

        {recommendedOffers.length > 0 ? (
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-text-primary">{t('recommended_offer')}</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {recommendedOffers.map((rec) => {
                const active = selectedPreset === rec.key;
                const saveVsList = listTotal != null ? roundMoney(listTotal - rec.amount) : null;
                return (
                  <button
                    key={rec.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applyPreset(rec.key, rec.amount)}
                    className={`flex flex-col rounded-lg border px-5 py-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus ${active ? 'border-accent-teal ring-1 ring-accent-teal' : 'border-border hover:border-card-border-hover'}`}
                  >
                    <span className="text-sm font-semibold text-text-secondary">{rec.title}</span>
                    <span className="mt-1 text-xl font-bold tracking-tight tabular-nums text-text-price">
                      {formatCurrency(rec.amount, currency)}
                    </span>
                    <span className="mt-1 text-sm text-text-tertiary">
                      {rec.hint}
                      {saveVsList != null && saveVsList > 0 ? (
                        <span className="tabular-nums">
                          {' '}
                          ·{' '}
                          {t('offer_saves', {
                            defaultValue: '{{amount}} tasarruf',
                            amount: formatCurrency(saveVsList, currency),
                          })}
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        ) : listingUnitPrice == null ? (
          <p className="text-sm text-status-warning-text">{t('list_price_unavailable_enter_your_total_')}</p>
        ) : null}

        {listTotal != null && (
          <dl className="space-y-2 border-t border-border-light pt-4 text-sm tabular-nums">
            <div className="flex justify-between gap-4">
              <dt className="text-text-secondary">
                {t('offer_listing_total', { defaultValue: 'İlan fiyatı ({{count}} adet)', count: qtyNum })}
              </dt>
              <dd className="text-text-primary">{formatCurrency(listTotal, currency)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 text-xl font-semibold tracking-tight text-text-primary">
              <dt>{t('offer_your_total', 'Teklifin')}</dt>
              <dd>{previewTotal != null ? formatCurrency(previewTotal, currency) : '-'}</dd>
            </div>
          </dl>
        )}

        <FieldError error={error} />
      </form>
    </Modal>
  );
};
export default MakeOfferModal;
