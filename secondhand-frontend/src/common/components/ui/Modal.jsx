import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const SIZES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  '2xl': 'max-w-6xl',
};

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

// Shared dialog shell: Esc and backdrop close it, focus moves in and stays inside while open.
// Esc is handled on the panel and stopped there, so a dialog opened from another dialog closes alone.
// `header` replaces the default title row; `title` still names the dialog for screen readers.
// `flush` drops the body padding for content that runs edge to edge, such as a wide table.
const Modal = ({
  isOpen,
  onClose,
  title,
  description,
  header,
  footer,
  size = 'md',
  flush = false,
  ariaLabelledBy,
  children,
}) => {
  const { t } = useTranslation();
  const panelRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Keep focus on an autoFocus field inside the dialog; otherwise focus the panel itself.
    if (!panelRef.current?.contains(previous)) panelRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose?.();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = panelRef.current.querySelectorAll(FOCUSABLE);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-modal flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 motion-safe:animate-fade-in"
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={ariaLabelledBy || undefined}
        aria-label={ariaLabelledBy ? undefined : title}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={`flex max-h-[90vh] w-full ${SIZES[size]} flex-col overflow-hidden rounded-t-xl bg-background-primary shadow-xl outline-none motion-safe:animate-sheet-in sm:rounded-xl`}
      >
        {header ||
          (title ? (
            <header className="flex items-start justify-between gap-4 px-6 pb-2 pt-6 sm:px-8 sm:pt-8">
              <div className="min-w-0">
                <h2 className="line-clamp-2 break-words text-xl font-semibold tracking-tight text-text-primary">
                  {title}
                </h2>
                {description ? (
                  <p className="mt-1 line-clamp-2 break-words text-sm text-text-tertiary">{description}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t('close', 'Kapat')}
                className="-mr-1 -mt-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-background-tertiary text-text-secondary transition-colors hover:bg-secondary-200 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </header>
          ) : null)}
        {/* With a footer the last lines fade out, so scrolled content does not end in a hard cut. */}
        <div
          className={`min-h-0 flex-1 overflow-y-auto ${flush ? '' : 'px-6 py-4 sm:px-8'} ${footer ? '[mask-image:linear-gradient(to_bottom,black_calc(100%-1rem),transparent)]' : 'pb-6 sm:pb-8'}`}
        >
          {children}
        </div>
        {footer ? (
          <footer className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-2 px-6 pb-6 pt-3 sm:px-8 sm:pb-8 [&>*]:w-full sm:[&>*]:w-auto">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>,
    document.body,
  );
};

export default Modal;
