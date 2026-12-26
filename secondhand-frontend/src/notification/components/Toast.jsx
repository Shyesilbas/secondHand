import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

const TYPE_ICON = {
  success: [CheckCircle2, 'text-status-success-text'],
  error: [XCircle, 'text-status-error-text'],
  warning: [AlertTriangle, 'text-status-warning-text'],
  info: [Info, 'text-accent-teal'],
};

// Long messages stay longer: about 55 ms per character, never under 4 seconds.
const readingTime = (text) => Math.max(4000, String(text ?? '').length * 55);

/** Short message that needs no answer. `onClose` gets the id and must be stable, or the timer restarts. */
const Toast = ({ id, type = 'success', message, title, onClose, autoClose = true, autoCloseDelay }) => {
  const { t } = useTranslation();
  const delay = autoCloseDelay ?? readingTime(message);

  useEffect(() => {
    if (!autoClose || delay <= 0) return undefined;
    const timer = setTimeout(() => onClose(id), delay);
    return () => clearTimeout(timer);
  }, [autoClose, delay, id, onClose]);

  const [Icon, iconColor] = TYPE_ICON[type] || TYPE_ICON.info;

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className="pointer-events-auto flex w-full items-start gap-3 rounded-lg border border-border-light bg-background-primary py-4 pl-5 pr-3 shadow-xl motion-safe:animate-sheet-in sm:w-96"
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} strokeWidth={1.5} aria-hidden />
      <div className="min-w-0 flex-1 break-words">
        {title && <p className="text-base font-bold tracking-tight text-text-primary">{title}</p>}
        {message && <p className="text-sm text-text-secondary">{message}</p>}
      </div>
      <button
        type="button"
        onClick={() => onClose(id)}
        className="-mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-tertiary transition-colors hover:bg-background-tertiary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        aria-label={t('close')}
      >
        <X className="h-4 w-4" strokeWidth={1.5} aria-hidden />
      </button>
    </div>
  );
};

export default Toast;
