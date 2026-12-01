import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal } from '../../common/components/ui/index.js';
import { inputError, inputNormal } from '../../common/components/forms/inputStyles.js';

const AdminActionReasonModal = ({
  open,
  title,
  description,
  confirmLabel,
  confirmVariant = 'primary',
  isPending = false,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setReason('');
      setTouched(false);
    }
  }, [open]);

  if (!open) return null;

  const trimmed = reason.trim();
  const invalid = touched && trimmed.length < 3;

  const handleSubmit = (e) => {
    e.preventDefault();
    setTouched(true);
    if (trimmed.length < 3) return;
    onConfirm(trimmed);
  };

  return (
    <Modal isOpen={open} onClose={isPending ? undefined : onClose} title={title} size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        {description && <p className="text-sm text-text-secondary">{description}</p>}

        <div>
          <label htmlFor="admin-action-reason" className="block text-sm font-medium text-text-primary mb-1.5">
            {t('admin_reason_label', 'İşlem Gerekçesi (Denetim Kaydı İçin Zorunlu)')}
          </label>
          <textarea
            id="admin-action-reason"
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            placeholder={t('admin_reason_placeholder', 'Bu işlemin nedenini kısaca açıklayın...')}
            className={invalid ? inputError : inputNormal}
            disabled={isPending}
            autoFocus
          />
          {invalid && (
            <p className="text-status-error-text text-xs mt-1">
              {t('admin_reason_min_error', 'Lütfen en az 3 karakterlik bir gerekçe girin.')}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-light">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={isPending}>
            {t('cancel', 'Vazgeç')}
          </Button>
          <Button type="submit" variant={confirmVariant} size="sm" disabled={isPending}>
            {isPending ? t('saving', 'İşleniyor...') : confirmLabel || t('confirm', 'Onayla')}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default AdminActionReasonModal;
