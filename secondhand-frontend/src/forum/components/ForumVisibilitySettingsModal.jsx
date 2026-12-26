import { useTranslation } from 'react-i18next';
import { useMemo, useState } from 'react';
import { Chip } from '../../common/components/forms/FormPrimitives.jsx';
import { Button, Modal } from '../../common/components/ui/index.js';
import {
  getForumVisibilitySettings,
  setForumCommentAuthorVisibility,
  setForumThreadAuthorVisibility,
} from '../utils/forumVisibilitySettings.js';
import { FORUM_AUTHOR_VISIBILITY } from '../forumConstants.js';

const normalize = (value) =>
  value === FORUM_AUTHOR_VISIBILITY.DISPLAY_NAME
    ? FORUM_AUTHOR_VISIBILITY.DISPLAY_NAME
    : FORUM_AUTHOR_VISIBILITY.ANONYMOUS;

export const ForumVisibilitySettingsModal = ({ isOpen, onClose }) => {
  const { t } = useTranslation();
  const initial = useMemo(() => getForumVisibilitySettings(), []);
  const [threadVisibility, setThreadVisibility] = useState(normalize(initial.threadAuthorVisibility));
  const [commentVisibility, setCommentVisibility] = useState(normalize(initial.commentAuthorVisibility));

  const handleClose = () => {
    onClose?.();
  };

  const setThread = (v) => {
    const next = normalize(v);
    setThreadVisibility(next);
    setForumThreadAuthorVisibility(next);
  };

  const setComment = (v) => {
    const next = normalize(v);
    setCommentVisibility(next);
    setForumCommentAuthorVisibility(next);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={t('forum_settings', 'Forum ayarları')}
      size="md"
      footer={
        <Button variant="soft" onClick={handleClose}>
          {t('done', 'Bitti')}
        </Button>
      }
    >
      <p className="text-sm text-text-secondary">
        {t('choose_how_your_name_appears_when_postin', 'Gönderi yaparken isminizin nasıl görüneceğini seçin')}
      </p>
      <p className="mt-1 text-sm text-text-tertiary">
        {t('updates_do_not_affect_existing_threads_o', 'Güncellemeler mevcut konuları veya yorumları etkilemez.')}
      </p>
      <div className="mt-5 space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-text-primary">
            {t('new_thread_author', 'Yeni konu yazarı')}
          </legend>
          <div className="flex flex-wrap gap-2">
            <Chip
              selected={threadVisibility === FORUM_AUTHOR_VISIBILITY.ANONYMOUS}
              onClick={() => setThread(FORUM_AUTHOR_VISIBILITY.ANONYMOUS)}
            >
              {t('anonymous', 'Anonim')}
            </Chip>
            <Chip
              selected={threadVisibility === FORUM_AUTHOR_VISIBILITY.DISPLAY_NAME}
              onClick={() => setThread(FORUM_AUTHOR_VISIBILITY.DISPLAY_NAME)}
            >
              {t('display_name', 'Görünen ad')}
            </Chip>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-text-primary">
            {t('comment_author', 'Yorum yazarı')}
          </legend>
          <div className="flex flex-wrap gap-2">
            <Chip
              selected={commentVisibility === FORUM_AUTHOR_VISIBILITY.ANONYMOUS}
              onClick={() => setComment(FORUM_AUTHOR_VISIBILITY.ANONYMOUS)}
            >
              {t('anonymous', 'Anonim')}
            </Chip>
            <Chip
              selected={commentVisibility === FORUM_AUTHOR_VISIBILITY.DISPLAY_NAME}
              onClick={() => setComment(FORUM_AUTHOR_VISIBILITY.DISPLAY_NAME)}
            >
              {t('display_name', 'Görünen ad')}
            </Chip>
          </div>
        </fieldset>
      </div>
    </Modal>
  );
};
