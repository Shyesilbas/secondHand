import { useTranslation } from 'react-i18next';
import Modal from '../../common/components/ui/Modal.jsx';
import Button from '../../common/components/ui/Button.jsx';

const ClearCartModal = ({
  isOpen,
  onClose,
  onConfirm,
  isClearing = false
}) => {
  const { t } = useTranslation();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('clear_cart', 'Sepeti Temizle')}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isClearing}>
            {t('cancel', 'İptal')}
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={isClearing}>
            {isClearing ? t('clearing', 'Temizleniyor...') : t('clear_cart', 'Sepeti Temizle')}
          </Button>
        </>
      }
    >
      <p className="text-sm text-text-secondary">
        {t('are_you_sure_you_want_to_remove_all_item', 'Sepetinizdeki tüm ürünleri kaldırmak istediğinize emin misiniz? Bu işlem geri alınamaz.')}
      </p>
    </Modal>
  );
};

export default ClearCartModal;
