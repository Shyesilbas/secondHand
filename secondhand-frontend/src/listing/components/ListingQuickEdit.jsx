import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useId, useState } from 'react';
import { listingService } from '../services/listingService.js';
import { PriceInput } from '../../common/components/ui/PriceInput.jsx';
import Button from '../../common/components/ui/Button.jsx';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import { NON_PURCHASABLE_TYPES } from '../types/index.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';

/** Stock and price of one listing with a single save; only the changed fields are sent. */
export const ListingQuickEdit = ({ listing, onChanged, showSuccess, showError }) => {
  const { t } = useTranslation();
  const qtyId = useId();
  const priceId = useId();
  const [qty, setQty] = useState(String(listing.quantity ?? 0));
  const [price, setPrice] = useState(listing.price ?? 0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setQty(String(listing.quantity ?? 0));
  }, [listing.quantity]);

  useEffect(() => {
    setPrice(listing.price ?? 0);
  }, [listing.price]);

  const showQty = !NON_PURCHASABLE_TYPES.includes(listing?.type);
  const nextQty = parseInt(qty, 10);
  const nextPrice = Number(price);
  const qtyChanged = showQty && String(qty) !== String(listing.quantity ?? 0);
  const priceChanged = nextPrice !== Number(listing.price ?? 0);
  const valid = (!qtyChanged || (Number.isFinite(nextQty) && nextQty >= 1)) && (!priceChanged || (Number.isFinite(nextPrice) && nextPrice >= 0));
  const canSave = !saving && valid && (qtyChanged || priceChanged);

  const save = useCallback(async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      if (qtyChanged) await listingService.updateQuantity(listing.id, nextQty);
      if (priceChanged) await listingService.updatePrice(listing.id, nextPrice);
      showSuccess(
        t('updated_title', 'Güncellendi'),
        qtyChanged ? t('listing_stock_updated', 'Stok adedi güncellendi.') : t('listing_price_updated', 'Fiyat güncellendi.')
      );
    } catch (e) {
      showError(t('update_failed_title', 'Güncellenemedi'), getErrorMessage(e, t('listing_update_failed', 'İlan güncellenemedi.')));
    } finally {
      // Refetch after a failure too: the stock may already be saved when the price is refused.
      onChanged?.();
      setSaving(false);
    }
  }, [canSave, qtyChanged, priceChanged, nextQty, nextPrice, listing.id, onChanged, showSuccess, showError, t]);

  const onEnter = e => e.key === 'Enter' && save();

  return (
    <div className="flex items-center gap-2">
      {showQty && (
        <div className="w-20">
          <label htmlFor={qtyId} className="sr-only">{t('qty')}</label>
          <input
            id={qtyId}
            type="number"
            min={1}
            value={qty}
            onChange={e => setQty(e.target.value)}
            onKeyDown={onEnter}
            title={t('qty')}
            className={`${inputNormal} tabular-nums`}
          />
        </div>
      )}
      <div className="w-32">
        <label htmlFor={priceId} className="sr-only">{t('price')}</label>
        <PriceInput
          id={priceId}
          value={price}
          onChange={n => setPrice(p => (n != null ? n : p))}
          onKeyDown={onEnter}
          title={`${t('price')} (${listing.currency || 'TRY'})`}
          className="tabular-nums"
        />
      </div>
      <Button size="sm" onClick={save} disabled={!canSave}>
        {saving ? t('saving', 'Kaydediliyor...') : t('save', 'Kaydet')}
      </Button>
    </div>
  );
};
