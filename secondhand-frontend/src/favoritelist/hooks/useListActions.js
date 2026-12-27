import { useTranslation } from 'react-i18next';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { useDeleteFavoriteList } from './useFavoriteLists.js';

/** Asks first, then deletes; `onDeleted` runs after the list is gone. */
export const useConfirmDeleteList = (onDeleted) => {
  const { t } = useTranslation();
  const notification = useNotification();
  const { mutate } = useDeleteFavoriteList();
  return (listId) =>
    notification.showConfirmation(
      t('favorite_list_delete_list_title', 'Listeyi sil'),
      t('favorite_list_delete_list_confirm', 'Bu listeyi silmek istediğine emin misin? Bu işlem geri alınamaz.'),
      () => mutate(listId, { onSuccess: onDeleted }),
      { confirmLabel: t('delete', 'Sil'), danger: true },
    );
};
