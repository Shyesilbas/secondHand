import { useTranslation } from 'react-i18next';
import { formatDateTime, formatSmartEmailDate } from '../../common/formatters.js';
import { Trash2 } from 'lucide-react';
import { Button } from '../../common/components/ui/index.js';
import { EMAIL_TYPE_LABELS, extractEmailPreview, stripEmailEmojis } from '../emails.js';

const EmailListItem = ({ email, isSelected, onSelect, onDelete, isDeleting }) => {
  const { t } = useTranslation();

  const isUnread = !email.read && !email.isRead;
  const cleanSubject = stripEmailEmojis(email?.subject || '').trim() || t('untitled_email', '(Başlıksız E-Posta)');
  const previewText = extractEmailPreview(email?.content, email?.subject);
  const categoryLabel = EMAIL_TYPE_LABELS[email?.emailType] || t('email', 'E-posta');

  return (
    <li className="group relative">
      <button
        type="button"
        aria-current={isSelected ? 'true' : undefined}
        onClick={() => onSelect(email)}
        className={`block w-full rounded-lg px-4 py-3.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus ${
          isSelected ? 'bg-secondary-200' : 'hover:bg-background-tertiary'
        }`}
      >
        <span className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2">
            {isUnread && (
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent-teal"
                role="img"
                aria-label={t('unread', 'Okunmadı')}
              />
            )}
            <span className="truncate text-sm text-text-tertiary">{categoryLabel}</span>
          </span>

          <time
            dateTime={email.sentAt || undefined}
            className="shrink-0 text-sm tabular-nums text-text-tertiary transition-opacity duration-150 md:group-focus-within:opacity-0 md:group-hover:opacity-0"
          >
            {formatSmartEmailDate(email.sentAt) || formatDateTime(email.sentAt)}
          </time>
        </span>

        <span className={`mt-0.5 line-clamp-1 text-base text-text-primary ${isUnread ? 'font-bold' : 'font-medium'}`}>
          {cleanSubject}
        </span>

        {previewText && <span className="mt-0.5 line-clamp-1 text-sm text-text-tertiary">{previewText}</span>}
      </button>

      <div className="pointer-events-none absolute right-2.5 top-2.5 hidden opacity-0 transition-opacity duration-150 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 md:block">
        <Button
          variant="danger"
          size="icon"
          onClick={() => onDelete(email.id, cleanSubject)}
          disabled={isDeleting}
          title={t('delete', 'Sil')}
          aria-label={`${t('delete_email', 'E-postayı sil')}: ${cleanSubject}`}
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        </Button>
      </div>
    </li>
  );
};

export default EmailListItem;
