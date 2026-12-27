import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { listingService } from '../services/listingService.js';
import { LISTING_STATUS, NON_PURCHASABLE_TYPES } from '../types/index.js';

export const MIN_QUANTITY = 1; // Backend UpdateQuantityRequest enforces @Min(1).

const toQuantity = (value) => {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : null;
};

/** Price and stock of one listing edited together: what changed, whether it is valid, and one save for both. */
export const useListingQuickSave = ({ listing, onChanged, showSuccess, showError }) => {
  const { t } = useTranslation();
  const initialPrice = Number(listing?.price) || 0;
  const initialQty = Number(listing?.quantity ?? MIN_QUANTITY);
  const [baseline, setBaseline] = useState({ price: initialPrice, qty: initialQty });
  const [priceVal, setPriceVal] = useState(initialPrice);
  const [qtyText, setQtyText] = useState(String(initialQty));

  // Reset the form only when a different listing is shown; a refetch of the same
  // listing after saving must not wipe values the owner has not saved yet.
  useEffect(() => {
    const price = Number(listing?.price) || 0;
    const qty = Number(listing?.quantity ?? MIN_QUANTITY);
    setBaseline({ price, qty });
    setPriceVal(price);
    setQtyText(String(qty));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listing?.id]);

  const canEdit = listing?.status !== LISTING_STATUS.SOLD;
  const showQty = !NON_PURCHASABLE_TYPES.includes(listing?.type);

  // Two requests: one can be saved while the other is refused, so the result lists both.
  const { mutateAsync, isPending: isSaving } = useMutation({
    mutationFn: async ({ price, quantity }) => {
      const saved = {};
      const failed = [];
      if (price != null) {
        try {
          await listingService.updatePrice(listing.id, price);
          saved.price = price;
        } catch (e) {
          failed.push(getErrorMessage(e, t('price_update_failed', 'Fiyat güncellenemedi.')));
        }
      }
      if (quantity != null) {
        try {
          await listingService.updateQuantity(listing.id, quantity);
          saved.qty = quantity;
        } catch (e) {
          failed.push(getErrorMessage(e, t('stock_update_failed', 'Stok güncellenemedi.')));
        }
      }
      return { saved, failed };
    },
    onSuccess: ({ saved, failed }) => {
      setBaseline((prev) => ({ ...prev, ...saved }));
      if (Object.keys(saved).length) onChanged?.(listing.id);
      if (failed.length) {
        showError?.(t('update_failed', 'Güncelleme başarısız'), failed.join(' '));
      } else {
        showSuccess?.(
          t('changes_saved', 'Değişiklikler kaydedildi'),
          t('listing_updated_desc', 'İlan bilgileri güncellendi.'),
        );
      }
    },
  });

  const qty = toQuantity(qtyText);
  const priceValid = Number.isFinite(priceVal) && priceVal > 0;
  const qtyValid = qty != null && qty >= MIN_QUANTITY;
  const priceDirty = canEdit && priceVal !== baseline.price;
  const qtyDirty = canEdit && showQty && qty !== baseline.qty;
  const isDirty = priceDirty || qtyDirty;
  const canSave = isDirty && !isSaving && (!priceDirty || priceValid) && (!qtyDirty || qtyValid);

  const changeQty = (delta) => {
    const next = Math.max(MIN_QUANTITY, (qty ?? baseline.qty) + delta);
    setQtyText(String(next));
  };

  /** Resolves true when every changed field was saved. */
  const handleSave = async () => {
    if (!canSave) return false;
    const { failed } = await mutateAsync({ price: priceDirty ? priceVal : null, quantity: qtyDirty ? qty : null });
    return failed.length === 0;
  };

  const handleReset = () => {
    setPriceVal(baseline.price);
    setQtyText(String(baseline.qty));
  };

  return {
    canEdit,
    showQty,
    baseline,
    priceVal,
    setPriceVal,
    priceDirty,
    priceValid,
    qty,
    qtyText,
    setQtyText,
    qtyDirty,
    qtyValid,
    changeQty,
    isDirty,
    isSaving,
    canSave,
    save: handleSave,
    reset: handleReset,
  };
};
