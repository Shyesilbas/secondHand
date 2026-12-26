import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { Globe, Lock } from 'lucide-react';
import { Button, Modal } from '../../common/components/ui/index.js';
import { useCreateFavoriteList, useUpdateFavoriteList } from '../hooks/useFavoriteLists.js';
import { Chip } from '../../common/components/forms/FormPrimitives.jsx';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import logger from '../../common/utils/logger.js';
import { FAVORITE_LIST_MODAL_LIMITS } from '../favoriteListConstants.js';
const FavoriteListModal = ({ isOpen, onClose, editList = null, onSuccess }) => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    isPublic: false,
  });
  const createMutation = useCreateFavoriteList();
  const updateMutation = useUpdateFavoriteList();
  useEffect(() => {
    if (editList) {
      setFormData({
        name: editList.name || '',
        description: editList.description || '',
        isPublic: editList.isPublic || false,
      });
    } else {
      setFormData({
        name: '',
        description: '',
        isPublic: false,
      });
    }
  }, [editList, isOpen]);
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editList) {
        await updateMutation.mutateAsync({
          listId: editList.id,
          data: formData,
        });
      } else {
        await createMutation.mutateAsync(formData);
      }
      onSuccess?.();
      onClose();
    } catch (error) {
      // The mutation hook shows the error toast; keep the form open with the user's input.
      logger.error('Error saving list:', error);
    }
  };
  const isLoading = createMutation.isPending || updateMutation.isPending;
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editList ? t('list_edit_title', 'Listeyi düzenle') : t('list_create_title', 'Yeni liste oluştur')}
      size="sm"
      footer={
        <>
          <Button variant="soft" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" form="favorite-list-form" disabled={isLoading || !formData.name.trim()}>
            {isLoading
              ? t('saving_progress', 'Kaydediliyor…')
              : editList
                ? t('save_changes', 'Değişiklikleri Kaydet')
                : t('list_create_submit', 'Liste oluştur')}
          </Button>
        </>
      }
    >
      <form id="favorite-list-form" onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="favorite-list-name" className="mb-1.5 block text-sm font-semibold text-text-primary">
            {t('list_name')}
          </label>
          <input
            id="favorite-list-name"
            type="text"
            value={formData.name}
            onChange={(e) =>
              setFormData({
                ...formData,
                name: e.target.value,
              })
            }
            placeholder={t('e_g_home_decoration')}
            className={inputNormal}
            maxLength={FAVORITE_LIST_MODAL_LIMITS.NAME_MAX}
            required
            autoFocus
          />
        </div>

        <div>
          <label htmlFor="favorite-list-description" className="mb-1.5 block text-sm font-semibold text-text-primary">
            {t('description_optional')}
          </label>
          <textarea
            id="favorite-list-description"
            value={formData.description}
            onChange={(e) =>
              setFormData({
                ...formData,
                description: e.target.value,
              })
            }
            placeholder={t('a_short_description_about_the_list')}
            className={`${inputNormal} resize-none`}
            rows={3}
            maxLength={FAVORITE_LIST_MODAL_LIMITS.DESCRIPTION_MAX}
          />
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-text-primary">{t('privacy')}</legend>
          <div className="flex flex-wrap gap-2">
            <Chip selected={!formData.isPublic} onClick={() => setFormData({ ...formData, isPublic: false })}>
              <Lock className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              {t('private')}
            </Chip>
            <Chip selected={formData.isPublic} onClick={() => setFormData({ ...formData, isPublic: true })}>
              <Globe className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              {t('public')}
            </Chip>
          </div>
          <p className="mt-2 text-sm text-text-tertiary">
            {formData.isPublic
              ? t('list_public_hint', 'Herkes bu listeyi görebilir ve beğenebilir')
              : t('list_private_hint', 'Bu listeyi yalnızca siz görebilirsiniz')}
          </p>
        </fieldset>
      </form>
    </Modal>
  );
};
export default FavoriteListModal;
