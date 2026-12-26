import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { Button, Modal } from '../common/components/ui/index.js';

const TYPE_ICON = {
  success: [CheckCircle2, 'bg-status-success-bg text-status-success-text'],
  error: [XCircle, 'bg-status-error-bg text-status-error-text'],
  warning: [AlertTriangle, 'bg-status-warning-bg text-status-warning-text'],
  info: [Info, 'bg-accent-teal-50 text-accent-teal-800'],
};

/**
 * Message or question that needs an answer. `type: 'confirm'` shows no icon: the title is the question.
 * Without a close button the dialog only closes through its actions (e.g. a confirm that must reset caller state).
 */
const NotificationModal = ({
  isOpen,
  onClose,
  type = 'info',
  title,
  message,
  errorCode,
  actions = [],
  autoClose = true,
  autoCloseDelay = 5000,
  showCloseButton = true,
  size = 'sm',
}) => {
  const { t } = useTranslation();
  useEffect(() => {
    if (!isOpen || !autoClose || autoCloseDelay <= 0) return undefined;
    const timer = setTimeout(() => onClose?.(), autoCloseDelay);
    return () => clearTimeout(timer);
  }, [isOpen, autoClose, autoCloseDelay, onClose]);

  const close = () => onClose?.();
  const [Icon, iconColor] = TYPE_ICON[type] || [];

  const header = (
    <header className="relative px-6 pb-1 pt-6 sm:px-8 sm:pt-8">
      {Icon && (
        <span className={`mb-4 flex h-12 w-12 items-center justify-center rounded-full ${iconColor}`}>
          <Icon className="h-6 w-6" strokeWidth={1.5} aria-hidden />
        </span>
      )}
      <h2
        className={`break-words text-xl font-semibold tracking-tight text-text-primary ${showCloseButton && !Icon ? 'pr-12' : ''}`}
      >
        {title}
      </h2>
      {showCloseButton && (
        <button
          type="button"
          onClick={close}
          aria-label={t('close')}
          className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-background-tertiary text-text-secondary transition-colors hover:bg-secondary-200 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus sm:right-7 sm:top-6"
        >
          <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        </button>
      )}
    </header>
  );

  const footer =
    actions.length > 0 ? (
      actions.map((action, index) => (
        <Button
          key={`action-${action.label || ''}-${index}`}
          variant={action.danger ? 'destructive' : action.primary ? 'primary' : 'soft'}
          onClick={() => {
            action.onClick?.();
            if (action.closeOnClick !== false) close();
          }}
        >
          {action.label}
        </Button>
      ))
    ) : !autoClose ? (
      <Button onClick={close}>{t('okay')}</Button>
    ) : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={showCloseButton ? close : () => {}}
      title={title || type}
      header={header}
      footer={footer}
      size={size}
    >
      {message && <p className="whitespace-pre-line break-words text-base text-text-secondary">{message}</p>}
      {errorCode && (
        <p className="mt-2 break-words text-xs text-text-tertiary">
          {t('error_code_label', 'Hata kodu')}: {errorCode}
        </p>
      )}
    </Modal>
  );
};

export default NotificationModal;
