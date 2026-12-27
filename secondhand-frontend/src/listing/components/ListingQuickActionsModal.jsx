import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal } from '../../common/components/ui/index.js';
import { useListingQuickSave } from '../hooks/useListingQuickSave.js';
import ListingActionList from './quickActions/ListingActionList.jsx';
import ListingSummary from './quickActions/ListingSummary.jsx';
import PriceStockFields from './quickActions/PriceStockFields.jsx';

const ShowcaseModal = lazy(() => import('../../showcase/components/ShowcaseModal.jsx'));

// Owner listing management: one form for price + stock with a single save, then grouped actions.
// Irreversible actions sit in their own group at the bottom and keep the confirmation step.
const ListingQuickActionsModal = ({
  isOpen,
  onClose,
  listing,
  actions,
  listingInShowcase = false,
  activeShowcase = null,
  onChanged,
  showSuccess,
  showError,
}) => {
  const { t } = useTranslation();
  const [isShowcaseModalOpen, setIsShowcaseModalOpen] = useState(false);
  const form = useListingQuickSave({ listing, onChanged, showSuccess, showError });

  if (!isOpen || !listing) return null;

  const currency = listing.currency || 'TRY';

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={t('manage_listing', 'İlanı yönet')}
        size="md"
        footer={
          <div className="flex w-full items-center justify-between gap-3">
            <p className="min-w-0 truncate text-sm text-text-tertiary" aria-live="polite">
              {form.isDirty ? t('unsaved_changes', 'Kaydedilmemiş değişiklik var') : ''}
            </p>
            <div className="flex shrink-0 items-center gap-2">
              {form.isDirty ? (
                <Button variant="soft" onClick={form.reset} disabled={form.isSaving}>
                  {t('discard', 'Vazgeç')}
                </Button>
              ) : (
                <Button variant="soft" onClick={onClose}>
                  {t('close', 'Kapat')}
                </Button>
              )}
              {form.canEdit && (
                <Button onClick={form.save} disabled={!form.canSave}>
                  {form.isSaving ? t('saving', 'Kaydediliyor...') : t('save_changes', 'Değişiklikleri Kaydet')}
                </Button>
              )}
            </div>
          </div>
        }
      >
        <div className="space-y-8">
          <ListingSummary
            listing={listing}
            price={form.baseline.price}
            currency={currency}
            listingInShowcase={listingInShowcase}
          />
          {form.canEdit && <PriceStockFields form={form} currency={currency} />}
          <ListingActionList
            status={listing.status}
            actions={actions}
            listingInShowcase={listingInShowcase}
            activeShowcase={activeShowcase}
            onOpenShowcase={() => setIsShowcaseModalOpen(true)}
          />
        </div>
      </Modal>
      {isShowcaseModalOpen && (
        <Suspense fallback={null}>
          <ShowcaseModal
            isOpen={isShowcaseModalOpen}
            onClose={() => setIsShowcaseModalOpen(false)}
            listingId={listing.id}
            listingTitle={listing.title}
            isExtension={listingInShowcase}
            showcaseId={activeShowcase?.id}
            onSuccess={() => {
              setIsShowcaseModalOpen(false);
              onChanged?.(listing.id);
            }}
          />
        </Suspense>
      )}
    </>
  );
};

export default ListingQuickActionsModal;
