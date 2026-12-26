import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { EyeOff, PlayCircle } from 'lucide-react';
import Modal from '../../common/components/ui/Modal.jsx';
import Button from '../../common/components/ui/Button.jsx';
import { ChoiceTile } from '../../common/components/forms/FormPrimitives.jsx';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { parseError } from '../../common/errorHandler.js';
import { listingService } from '../services/listingService.js';

// Seller-wide status changes. Each one covers every listing in its source status on every page,
// independent of select mode and paging; the backend runs it in one transaction.
const OPTIONS = [
  {
    id: 'reactivate',
    icon: PlayCircle,
    title: 'status_update_reactivate_title',
    desc: 'status_update_reactivate_desc',
    done: 'bulk_reactivated',
    run: () => listingService.reactivateAllInactive(),
  },
  {
    id: 'deactivate',
    icon: EyeOff,
    title: 'status_update_deactivate_title',
    desc: 'status_update_deactivate_desc',
    done: 'bulk_deactivated',
    run: () => listingService.deactivateAllActive(),
  },
];

const MyListingsStatusModal = ({ isOpen, onClose, onDone }) => {
  const { t } = useTranslation();
  const notification = useNotification();
  const [choice, setChoice] = useState(OPTIONS[0].id);
  const [pending, setPending] = useState(false);
  const option = OPTIONS.find((item) => item.id === choice);

  const close = () => {
    if (pending) return;
    setChoice(OPTIONS[0].id);
    onClose();
  };

  const apply = async () => {
    setPending(true);
    try {
      const { updatedCount } = await option.run();
      if (updatedCount > 0) {
        notification.showSuccess(t('success'), t(option.done, { count: updatedCount }));
      } else {
        notification.showSuccess(t('status_update_none_title'), t('status_update_none_body'));
      }
      onDone();
      setChoice(OPTIONS[0].id);
      onClose();
    } catch (err) {
      const parsed = parseError(err);
      notification.showError(t('bulk_status_failed'), parsed.message, {
        errorCode: parsed.errorCode,
        autoClose: false,
      });
    } finally {
      setPending(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      size="sm"
      title={t('status_update')}
      description={t('status_update_desc')}
      footer={
        <>
          <Button variant="soft" onClick={close} disabled={pending}>
            {t('cancel', 'İptal')}
          </Button>
          <Button onClick={apply} disabled={pending}>
            {pending ? t('bulk_applying') : t('apply')}
          </Button>
        </>
      }
    >
      <fieldset className="space-y-2">
        <legend className="sr-only">{t('status_update')}</legend>
        {OPTIONS.map((item) => {
          const Icon = item.icon;
          return (
            <ChoiceTile
              key={item.id}
              name="status-update"
              checked={item.id === choice}
              onSelect={() => setChoice(item.id)}
              title={
                <span className="inline-flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0 text-text-tertiary" strokeWidth={1.5} aria-hidden />
                  {t(item.title)}
                </span>
              }
              description={t(item.desc)}
            />
          );
        })}
      </fieldset>
    </Modal>
  );
};

export default MyListingsStatusModal;
