import { useTranslation } from 'react-i18next';
import { useEffect, useId, useMemo, useState } from 'react';
import { Button, Modal } from '../../common/components/ui/index.js';
import { Chip, FieldError, FieldLabel } from '../../common/components/forms/FormPrimitives.jsx';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { getForumVisibilitySettings } from '../utils/forumVisibilitySettings.js';
import { FORUM_AUTHOR_VISIBILITY, FORUM_CATEGORIES, FORUM_CATEGORY_LABELS } from '../forumConstants.js';

// Same limits as the backend's create request.
const TITLE = { min: 5, max: 150 };
const DESCRIPTION = { min: 10, max: 4000 };

const MinLengthHint = ({ length, min }) => {
  const { t } = useTranslation();
  if (length === 0 || length >= min) return null;
  return (
    <p className="mt-1.5 text-sm text-text-tertiary">
      {t('min_length_hint', { defaultValue: 'En az {{min}} karakter yaz.', min })}
    </p>
  );
};

export const ThreadComposerModal = ({ isOpen, onClose, category, onSubmit }) => {
  const { t } = useTranslation();
  const { user } = useAuthState();
  const titleInputId = useId();
  const descInputId = useId();

  const defaultCategory =
    category === FORUM_CATEGORIES.COMPLAINTS ? FORUM_CATEGORIES.COMPLAINTS : FORUM_CATEGORIES.SUGGESTIONS;
  const [selectedCategory, setSelectedCategory] = useState(defaultCategory);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedCategory(defaultCategory);
    }
  }, [isOpen, defaultCategory]);

  const canSubmit = useMemo(
    () =>
      String(title || '').trim().length >= TITLE.min &&
      String(description || '').trim().length >= DESCRIPTION.min &&
      !submitting,
    [description, submitting, title],
  );

  const authorPreview = useMemo(() => {
    const authorVisibility = getForumVisibilitySettings().threadAuthorVisibility;
    if (authorVisibility === FORUM_AUTHOR_VISIBILITY.ANONYMOUS) {
      return t('anonymous', 'Anonim');
    }
    const name = String(user?.name || '').trim();
    const surname = String(user?.surname || '').trim();
    const initial = surname ? `${surname.slice(0, 1).toUpperCase()}.` : '';
    const display = `${name}${initial ? ` ${initial}` : ''}`.trim();
    return display || t('user', 'Kullanıcı');
  }, [t, user?.name, user?.surname]);

  const reset = () => {
    setTitle('');
    setDescription('');
    setError('');
    setSubmitting(false);
  };

  const handleClose = () => {
    if (submitting) return;
    reset();
    onClose?.();
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await onSubmit?.({
        category: selectedCategory,
        title: String(title || '').trim(),
        description: String(description || '').trim(),
      });
      if (res?.ok === false) {
        setError(res?.error || t('forum_msg_publish_thread_failed', 'Konu yayınlanamadı.'));
        setSubmitting(false);
        return;
      }
      reset();
      onClose?.();
    } catch (e) {
      setError(getErrorMessage(e, t('forum_msg_publish_thread_failed', 'Konu yayınlanamadı.')));
      setSubmitting(false);
    }
  };

  const titleLen = String(title || '').trim().length;
  const descLen = String(description || '').trim().length;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={t('new_thread', 'Yeni Konu')}
      size="lg"
      footer={
        <>
          <Button variant="soft" onClick={handleClose} disabled={submitting}>
            {t('close', 'Kapat')}
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {submitting ? t('forum_publishing', 'Yayınlanıyor...') : t('forum_publish', 'Yayınla')}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <FieldError error={error} />

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-text-primary">
            {t('forum_category_label', 'Kategori')}
          </legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(FORUM_CATEGORY_LABELS).map(([id, item]) => (
              <Chip
                key={id}
                selected={selectedCategory === id}
                onClick={() => setSelectedCategory(id)}
                disabled={submitting}
              >
                {t(item.labelKey, item.label)}
              </Chip>
            ))}
          </div>
        </fieldset>

        <div>
          <FieldLabel htmlFor={titleInputId} counter={`${titleLen}/${TITLE.max}`}>
            {t('title', 'Başlık')}
          </FieldLabel>
          <input
            id={titleInputId}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={TITLE.max}
            className={inputNormal}
            placeholder={t('write_a_clear_descriptive_title', 'Açık ve açıklayıcı bir başlık yazın')}
            disabled={submitting}
          />
          <MinLengthHint length={titleLen} min={TITLE.min} />
        </div>

        <div>
          <FieldLabel htmlFor={descInputId} counter={`${descLen}/${DESCRIPTION.max}`}>
            {t('description', 'Açıklama')}
          </FieldLabel>
          <textarea
            id={descInputId}
            rows={6}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={DESCRIPTION.max}
            className={`${inputNormal} resize-none`}
            placeholder={t('add_details_about_your_thread', 'Konunuz hakkında detaylar ekleyin...')}
            disabled={submitting}
          />
          <MinLengthHint length={descLen} min={DESCRIPTION.min} />
        </div>

        <p className="text-sm text-text-secondary">
          {t('posting_as', 'Şu isimle gönderiliyor:')}{' '}
          <span className="font-medium text-text-primary">{authorPreview}</span>
        </p>
      </div>
    </Modal>
  );
};
