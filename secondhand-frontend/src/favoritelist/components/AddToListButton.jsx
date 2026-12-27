import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { List } from 'lucide-react';
import { useAuthState } from '../../auth/AuthContext.jsx';

const AddToListModal = lazy(() => import('./AddToListModal.jsx'));

/** Icon button whose look comes from the row it sits in (`className`). */
const AddToListButton = ({ listingId, listingTitle, className }) => {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const { user } = useAuthState();
  if (!user) return null;
  const label = t('add_to_list', 'Listeye ekle');
  return (
    <>
      <button type="button" onClick={() => setShowModal(true)} className={className} title={label} aria-label={label}>
        <List className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      </button>

      {showModal && (
        <Suspense fallback={null}>
          <AddToListModal
            isOpen
            onClose={() => setShowModal(false)}
            listingId={listingId}
            listingTitle={listingTitle}
          />
        </Suspense>
      )}
    </>
  );
};

export default AddToListButton;
