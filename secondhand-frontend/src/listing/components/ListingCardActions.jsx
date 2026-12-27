import { isActiveShowcase } from '../../showcase/showcaseConstants.js';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useShowcaseQueries } from '../../showcase/hooks/queries.js';
import { useMyShowcases } from '../../showcase/hooks/useMyShowcases.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { useListingActions } from '../hooks/useListingActions.js';
import { Settings } from 'lucide-react';
import { buttonClasses } from '../../common/components/ui/buttonStyles.js';

const ListingQuickActionsModal = lazy(() => import('./ListingQuickActionsModal.jsx'));

const ListingCardActions = ({
  listing,
  onChanged,
  variant = 'icon',
  // Replaces the look of the icon button (e.g. the round button on a card photo).
  className = 'inline-flex h-8 w-8 items-center justify-center rounded border border-border bg-background-primary text-text-secondary transition-colors duration-150 ease-out hover:border-card-border-hover hover:text-text-primary focus-ring',
}) => {
  const { t } = useTranslation();
  const { user } = useAuthState();
  const { showSuccess, showError } = useNotification();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const isOwner = Boolean(user?.id && user.id === listing?.sellerId);
  const { isInShowcase } = useShowcaseQueries({ enabled: isOwner && isModalOpen });
  const { showcases: myShowcases = [] } = useMyShowcases(user?.id, { enabled: isOwner && isModalOpen });

  const actions = useListingActions({
    listing,
    onChanged,
    onCloseMenu: () => setIsModalOpen(false),
  });

  if (!isOwner) return null;

  const activeShowcase =
    isModalOpen && Array.isArray(myShowcases)
      ? myShowcases.find((s) => isActiveShowcase(s) && (s?.listing?.id || s?.listingId) === listing?.id)
      : null;
  const listingInShowcase = isModalOpen ? Boolean(isInShowcase(listing?.id) || activeShowcase) : false;

  return (
    <>
      {variant === 'button' ? (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsModalOpen(true);
          }}
          className={`${buttonClasses()} w-full`}
        >
          <Settings className="w-4 h-4" strokeWidth={1.5} />
          <span>{t('manage_listing', 'İlanı yönet')}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsModalOpen(true);
          }}
          className={className}
          title={t('manage_listing', 'İlanı yönet')}
          aria-label={t('manage_listing', 'İlanı yönet')}
        >
          <Settings className="w-4 h-4" strokeWidth={1.5} />
        </button>
      )}

      {isModalOpen && (
        <Suspense fallback={null}>
          <ListingQuickActionsModal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            listing={listing}
            actions={actions}
            listingInShowcase={listingInShowcase}
            activeShowcase={activeShowcase}
            onChanged={onChanged}
            showSuccess={showSuccess}
            showError={showError}
          />
        </Suspense>
      )}
    </>
  );
};

export default ListingCardActions;
