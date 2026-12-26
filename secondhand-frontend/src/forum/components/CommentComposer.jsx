import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../common/components/ui/index.js';
import { inputNormal } from '../../common/components/forms/inputStyles.js';

// Same limit as CreateForumCommentRequest.
const MAX_LENGTH = 4000;

/** Text field of a new comment or a reply; the buttons appear once there is something to send or cancel. */
export const CommentComposer = ({
  value,
  onChange,
  onSubmit,
  onCancel,
  placeholder,
  submitLabel,
  autoFocus = false,
}) => {
  const { t } = useTranslation();
  const [sending, setSending] = useState(false);
  const hasText = Boolean(value.trim());

  const submit = async () => {
    if (sending || !hasText) return;
    setSending(true);
    try {
      await onSubmit();
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={placeholder}
        placeholder={placeholder}
        autoFocus={autoFocus}
        disabled={sending}
        maxLength={MAX_LENGTH}
        rows={hasText || onCancel ? 3 : 1}
        className={`${inputNormal} resize-none text-base`}
      />
      {(hasText || onCancel) && (
        <div className="mt-2.5 flex justify-end gap-2">
          {onCancel && (
            <Button variant="soft" onClick={onCancel} disabled={sending}>
              {t('give_up', 'Vazgeç')}
            </Button>
          )}
          <Button onClick={submit} disabled={sending || !hasText}>
            {sending ? t('sending', 'Gönderiliyor...') : submitLabel}
          </Button>
        </div>
      )}
    </div>
  );
};
