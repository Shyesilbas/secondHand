import { useTranslation } from 'react-i18next';
import { Button, Modal } from '../../common/components/ui/index.js';

const RevokeSessionsModal = ({ isOpen, onClose, onConfirm, isLoading }) => {
  const { t } = useTranslation();

  return (
    <Modal
      isOpen={isOpen}
      onClose={isLoading ? () => {} : onClose}
      title={t('revoke_all_sessions', 'Tüm Oturumları Kapat')}
      size="sm"
      footer={
        <>
          <Button variant="soft" onClick={onClose} disabled={isLoading}>
            {t('give_up', 'Vazgeç')}
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={isLoading}>
            {isLoading ? t('revoking', 'Kapatılıyor...') : t('revoke_all_sessions', 'Tüm Oturumları Kapat')}
          </Button>
        </>
      }
    >
      <p className="text-base text-text-secondary">
        {t(
          'this_action_will_immediately_log_you_out',
          'Bu işlem seni tüm cihazlardan ve oturumlardan anında çıkarır. Tüm cihazlarda yeniden giriş yapman gerekir.',
        )}
      </p>
      <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-text-secondary">
        <li>{t('all_active_sessions_will_be_terminated', 'Tüm aktif oturumlar sonlandırılacak')}</li>
        <li>{t('you_ll_be_logged_out_from_all_devices', 'Tüm cihazlardan çıkış yapacaksın')}</li>
        <li className="text-status-error-text">{t('this_action_cannot_be_undone', 'Bu işlem geri alınamaz')}</li>
      </ul>
    </Modal>
  );
};

export default RevokeSessionsModal;
