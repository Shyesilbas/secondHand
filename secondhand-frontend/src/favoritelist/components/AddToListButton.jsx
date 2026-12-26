import { useTranslation } from 'react-i18next';
import { lazy, Suspense, useState } from 'react';
import { List } from 'lucide-react';
import { useAuthState } from '../../auth/AuthContext.jsx';

const AddToListModal = lazy(() => import('./AddToListModal.jsx'));

const AddToListButton = ({ listingId, listingTitle, size = 'sm', className = '' }) => {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const { user } = useAuthState();
  if (!user) return null;
  const sizeClasses = {
    sm: 'h-8 w-8',
    md: 'h-9 w-9',
    lg: 'h-10 w-10',
  };
  const iconSizes = {
    sm: 'w-4 h-4',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  };
  const defaultClassName = `bg-background-primary text-text-secondary hover:text-text-primary border border-border hover:border-card-border-hover ${sizeClasses[size]} rounded flex items-center justify-center transition-colors duration-150`;
  const buttonClassName = className || defaultClassName;
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setShowModal(true);
        }}
        onMouseDown={(e) => e.stopPropagation()}
        className={buttonClassName}
        title={t('add_to_list')}
        aria-label={t('add_to_list')}
      >
        <List className={iconSizes[size]} strokeWidth={1.5} />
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
