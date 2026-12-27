import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { Check, Globe, List, Lock } from 'lucide-react';
import { Button, EmptyState, Modal, SkeletonList, RowButton } from '../../common/components/ui/index.js';
import {
  useAddItemToList,
  useListsContainingListing,
  useMyFavoriteLists,
  useRemoveItemFromList,
} from '../hooks/useFavoriteLists.js';
import FavoriteListModal from './FavoriteListModal.jsx';

const AddToListModal = ({ isOpen, onClose, listingId, listingTitle }) => {
  const { t } = useTranslation();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const { data: myLists = [], isLoading: listsLoading, refetch } = useMyFavoriteLists();
  const { data: containingData, refetch: refetchContaining } = useListsContainingListing(listingId);
  const containingListIds = containingData?.listIds || [];
  const addMutation = useAddItemToList();
  const removeMutation = useRemoveItemFromList();
  useEffect(() => {
    if (isOpen) {
      refetch();
      refetchContaining();
    }
  }, [isOpen, refetch, refetchContaining]);
  const close = () => {
    setShowCreateModal(false);
    onClose();
  };
  const handleToggleList = (listId) =>
    (containingListIds.includes(listId) ? removeMutation : addMutation).mutate({ listId, listingId });
  const handleCreateListSuccess = () => {
    refetch();
    refetchContaining();
    setShowCreateModal(false);
  };
  // The create form replaces this dialog instead of stacking a second modal on top of it.
  if (isOpen && showCreateModal) {
    return <FavoriteListModal isOpen onClose={() => setShowCreateModal(false)} onSuccess={handleCreateListSuccess} />;
  }
  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      title={t('add_to_list')}
      size="sm"
      footer={
        myLists.length > 0 ? (
          <Button variant="soft" onClick={() => setShowCreateModal(true)}>
            {t('create_new_list')}
          </Button>
        ) : null
      }
    >
      {listingTitle && <p className="mb-4 line-clamp-2 text-sm text-text-secondary">{listingTitle}</p>}
      {listsLoading ? (
        <SkeletonList />
      ) : myLists.length === 0 ? (
        <EmptyState
          icon={List}
          title={t('no_lists_yet')}
          description={t('create_your_first_list_to_organize_saved')}
          primaryAction={{
            label: t('create_your_first_list'),
            onClick: () => setShowCreateModal(true),
          }}
        />
      ) : (
        <ul className="-mx-3">
          {myLists.map((list) => {
            const isInList = containingListIds.includes(list.id);
            const isProcessing =
              (addMutation.isPending || removeMutation.isPending) &&
              (addMutation.variables?.listId === list.id || removeMutation.variables?.listId === list.id);
            return (
              <li key={list.id}>
                <RowButton onClick={() => handleToggleList(list.id)} disabled={isProcessing} aria-pressed={isInList}>
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${isInList ? 'border-primary bg-primary text-text-inverse' : 'border-border'}`}
                  >
                    {isInList && <Check className="h-4 w-4" strokeWidth={1.5} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-base font-semibold text-text-primary">{list.name}</span>
                      {list.isPublic ? (
                        <Globe
                          className="h-4 w-4 shrink-0 text-text-tertiary"
                          strokeWidth={1.5}
                          aria-label={t('list_public', 'Herkese açık')}
                        />
                      ) : (
                        <Lock
                          className="h-4 w-4 shrink-0 text-text-tertiary"
                          strokeWidth={1.5}
                          aria-label={t('list_private', 'Gizli')}
                        />
                      )}
                    </span>
                    <span className="block text-sm tabular-nums text-text-tertiary">
                      {t('favorite_list_item_total', '{{total}} ilan', { total: list.itemCount || 0 })}
                    </span>
                  </span>
                </RowButton>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
};
export default AddToListModal;
