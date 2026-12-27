import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { FieldLabel, QuantityStepper } from '../../common/components/forms/FormPrimitives.jsx';
import PriceField from '../../common/components/forms/PriceField.jsx';
import { Button, Modal } from '../../common/components/ui/index.js';
import { buttonClasses } from '../../common/components/ui/buttonStyles.js';
import { ROUTES } from '../../common/constants/routes.js';
import { useListingQuickSave } from '../hooks/useListingQuickSave.js';

/** Dialog for the price and stock of one listing with a single save; only the changed fields are sent. */
export const ListingQuickEdit = ({ listing, onClose, onChanged, showSuccess, showError }) => {
  const { t } = useTranslation();
  const formId = useId();
  const qtyId = useId();
  const priceId = useId();
  const form = useListingQuickSave({ listing, onChanged, showSuccess, showError });
  const { showQty } = form;

  const save = async (event) => {
    event.preventDefault();
    if (await form.save()) onClose();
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
          <Button type="submit" form={formId} size="lg" disabled={!form.canSave}>
            {form.isSaving ? t('saving', 'Kaydediliyor...') : t('save', 'Kaydet')}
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
            value={form.priceVal}
            onChange={(n) => form.setPriceVal(n ?? 0)}
            currency={listing.currency || 'TRY'}
            hasError={form.priceDirty && !form.priceValid}
          />
        </div>
        {showQty && (
          <div className="sm:w-1/2">
            <FieldLabel htmlFor={qtyId}>{t('quantity', 'Miktar')}</FieldLabel>
            <QuantityStepper
              id={qtyId}
              value={form.qtyText}
              onChange={form.setQtyText}
              hasError={form.qtyDirty && !form.qtyValid}
            />
          </div>
        )}
      </form>
    </Modal>
  );
};
