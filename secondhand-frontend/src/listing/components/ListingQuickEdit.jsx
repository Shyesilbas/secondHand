import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { FieldLabel, QuantityStepper } from '../../common/components/forms/FormPrimitives.jsx';
import PriceField from '../../common/components/forms/PriceField.jsx';
import { Button, Modal } from '../../common/components/ui/index.js';
import { buttonClasses } from '../../common/components/ui/Button.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { listingService } from '../services/listingService.js';
import { NON_PURCHASABLE_TYPES } from '../types/index.js';

/** Dialog for the price and stock of one listing with a single save; only the changed fields are sent. */
export const ListingQuickEdit = ({ listing, onClose, onChanged, showSuccess, showError }) => {
  const { t } = useTranslation();
  const formId = useId();
  const qtyId = useId();
  const priceId = useId();
  const [qty, setQty] = useState(String(listing.quantity ?? 0));
  const [price, setPrice] = useState(listing.price ?? 0);
  const [saving, setSaving] = useState(false);

  const showQty = !NON_PURCHASABLE_TYPES.includes(listing.type);
  const nextQty = Number.parseInt(qty, 10);
  const nextPrice = Number(price);
  const qtyChanged = showQty && String(qty) !== String(listing.quantity ?? 0);
  const priceChanged = nextPrice !== Number(listing.price ?? 0);
  const valid = (!qtyChanged || nextQty >= 1) && (!priceChanged || nextPrice > 0);
  const canSave = !saving && valid && (qtyChanged || priceChanged);

  const save = async (event) => {
    event.preventDefault();
    if (!canSave) return;
    setSaving(true);
    let saved = false;
    try {
      if (qtyChanged) await listingService.updateQuantity(listing.id, nextQty);
      if (priceChanged) await listingService.updatePrice(listing.id, nextPrice);
      showSuccess(t('changes_saved', 'Değişiklikler kaydedildi'), listing.title);
      saved = true;
    } catch (error) {
      showError(
        t('update_failed_title', 'Güncellenemedi'),
        getErrorMessage(error, t('listing_update_failed', 'İlan güncellenemedi.')),
      );
    } finally {
      // Refetch after a failure too: the stock may already be saved when the price is refused.
      onChanged?.();
      setSaving(false);
    }
    if (saved) onClose();
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={showQty ? t('price_and_stock', 'Fiyat ve stok') : t('price', 'Fiyat')}
      footer={
        <>
          <Link to={ROUTES.EDIT_LISTING(listing.id)} className={buttonClasses('ghost', 'lg')}>
            {t('edit_all_details', 'Tüm bilgileri düzenle')}
          </Link>
          <Button type="submit" form={formId} size="lg" disabled={!canSave}>
            {saving ? t('saving', 'Kaydediliyor...') : t('save', 'Kaydet')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={save} className="space-y-6">
        <div className="flex items-center gap-4">
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-md bg-background-tertiary">
            {listing.imageUrl && <img src={listing.imageUrl} alt="" className="h-full w-full object-contain" />}
          </div>
          <p className="line-clamp-2 min-w-0 break-words text-base font-semibold text-text-primary">{listing.title}</p>
        </div>
        <div>
          <FieldLabel htmlFor={priceId}>{t('price', 'Fiyat')}</FieldLabel>
          <PriceField
            id={priceId}
            value={price}
            onChange={setPrice}
            currency={listing.currency || 'TRY'}
            hasError={priceChanged && !(nextPrice > 0)}
          />
        </div>
        {showQty && (
          <div className="sm:w-1/2">
            <FieldLabel htmlFor={qtyId}>{t('quantity', 'Miktar')}</FieldLabel>
            <QuantityStepper id={qtyId} value={qty} onChange={setQty} hasError={qtyChanged && !(nextQty >= 1)} />
          </div>
        )}
      </form>
    </Modal>
  );
};
