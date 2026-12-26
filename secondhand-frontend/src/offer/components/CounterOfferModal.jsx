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

const CounterOfferModal = ({ isOpen, onClose, offer, onSuccess }) => {
  const { t } = useTranslation();
  const notification = useNotification();
  const [quantity, setQuantity] = useState(OFFER_DEFAULTS.MIN_QUANTITY);
  const [totalPrice, setTotalPrice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuantity(Number(offer?.quantity) || OFFER_DEFAULTS.MIN_QUANTITY);
    setTotalPrice(offer?.totalPrice != null ? String(offer.totalPrice) : '');
    setError(null);
  }, [isOpen, offer]);

  const currency = offer?.currency || offer?.listingCurrency || OFFER_DEFAULTS.FALLBACK_CURRENCY;
  const listingTitle = offer?.listingTitle || OFFER_DEFAULTS.FALLBACK_LISTING_TITLE;

  const previewTotal = useMemo(() => {
    const n = Number(totalPrice);
    if (!Number.isFinite(n) || n <= 0) return null;
    return n;
  }, [totalPrice]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setError(null);
    const q = Number(quantity);
    const total = Number(totalPrice);

    if (!offer?.id) {
      setError(t('offer_msg_offer_not_found', 'Teklif bulunamadı.'));
      return;
    }
    if (!Number.isFinite(q) || q < OFFER_DEFAULTS.MIN_QUANTITY) {
      setError(t('offer_msg_invalid_quantity', 'Adet en az 1 olmalıdır.'));
      return;
    }
    if (!Number.isFinite(total) || total <= OFFER_DEFAULTS.MIN_TOTAL_PRICE_EXCLUSIVE) {
      setError(t('offer_msg_invalid_total_price', 'Toplam fiyat 0’dan büyük olmalıdır.'));
      return;
    }

    setIsSubmitting(true);
    try {
      await offerService.counter(offer.id, {
        quantity: q,
        totalPrice: total,
      });
      notification?.showSuccess(null, t('offer_msg_counter_sent', 'Karşı teklifiniz gönderildi.'));
      onSuccess?.();
      onClose?.();
    } catch (err) {
      const msg = getErrorMessage(err, t('offer_msg_counter_failed', 'Karşı teklif gönderilemedi.'));
      setError(msg);
      notification?.showError(null, msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('counter_offer')}
      size="md"
      footer={
        <>
          <Button variant="soft" onClick={onClose} disabled={isSubmitting}>
            {t('cancel')}
          </Button>
          <Button type="submit" form="counter-offer-form" disabled={isSubmitting}>
            {isSubmitting ? t('sending', 'Gönderiliyor...') : t('send_counter_offer', 'Karşı Teklif Gönder')}
          </Button>
        </>
      }
    >
      <p className="mb-5 line-clamp-2 text-base text-text-secondary">{listingTitle}</p>
      <form id="counter-offer-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="counter-qty" className="mb-1.5 block text-sm font-semibold text-text-primary">
              {t('quantity')}
            </label>
            <input
              id="counter-qty"
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className={`${error ? inputError : inputNormal} tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="counter-total" className="mb-1.5 block text-sm font-semibold text-text-primary">
              {t('total_price')}
            </label>
            <input
              id="counter-total"
              type="number"
              min={0}
              step="0.01"
              value={totalPrice}
              onChange={(e) => setTotalPrice(e.target.value)}
              className={`${error ? inputError : inputNormal} tabular-nums`}
            />
          </div>
        </div>
        <p className="text-sm text-text-secondary">
          {t('countering_for')}
          <span className="font-bold tabular-nums text-text-primary"> {Number(quantity) || 1} </span>
          {t('item_s')}
          {previewTotal != null && (
            <>
              {' '}
              {t('total')}
              <span className="font-bold tabular-nums text-text-price"> {formatCurrency(previewTotal, currency)}</span>
            </>
          )}
        </p>
        <FieldError error={error} />
      </form>
    </Modal>
  );
};

export default CounterOfferModal;
