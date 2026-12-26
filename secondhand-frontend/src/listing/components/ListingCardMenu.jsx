import { lazy, Suspense, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Eye, HandCoins, List, MoreHorizontal, Scale } from 'lucide-react';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useCompareToggle } from '../../comparison/hooks/useCompareToggle.js';

const ListingInfoModal = lazy(() => import('./ListingInfoModal.jsx'));
const MakeOfferModal = lazy(() => import('../../offer/components/MakeOfferModal.jsx'));
const AddToListModal = lazy(() => import('../../favoritelist/components/AddToListModal.jsx'));

const DIALOG = { INFO: 'info', OFFER: 'offer', LIST: 'list' };
const ITEM =
  'flex cursor-pointer items-center gap-2.5 rounded px-3 py-2 text-sm font-medium text-text-primary outline-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-background-secondary data-[disabled]:text-text-tertiary';

const MenuItem = ({ icon: Icon, children, ...props }) => (
  <DropdownMenu.Item className={ITEM} {...props}>
    <Icon className="h-4 w-4 shrink-0 text-text-tertiary" strokeWidth={1.5} aria-hidden />
    {children}
  </DropdownMenu.Item>
);

/** The card actions that are used less often: offer, list, comparison and quick view. */
const ListingCardMenu = ({ listing, displayPrice, isOwner, canMakeOffer, className = '' }) => {
  const { t } = useTranslation();
  const { user } = useAuthState();
  const compare = useCompareToggle(listing);
  const [dialog, setDialog] = useState(null);
  const opensDialog = useRef(false);

  const openDialog = (name) => {
    opensDialog.current = true;
    setDialog(name);
  };
  const closeDialog = () => setDialog(null);
  // The menu gives focus back to its button when it closes, which would take it out of the dialog that just opened.
  const keepFocusInDialog = (event) => {
    if (opensDialog.current) event.preventDefault();
    opensDialog.current = false;
  };

  return (
    <>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild>
          <button type="button" className={className} aria-label={t('listing_card_menu', 'Diğer işlemler')}>
            <MoreHorizontal className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={6}
            onCloseAutoFocus={keepFocusInDialog}
            className="z-tooltip min-w-52 rounded-md border border-border bg-background-primary p-1.5 shadow-md"
          >
            <MenuItem icon={Eye} onSelect={() => openDialog(DIALOG.INFO)}>
              {t('quick_view', 'Hızlı Bakış')}
            </MenuItem>
            {canMakeOffer && (
              <MenuItem icon={HandCoins} onSelect={() => openDialog(DIALOG.OFFER)}>
                {t('make_offer', 'Teklif Ver')}
              </MenuItem>
            )}
            {user && (
              <MenuItem icon={List} onSelect={() => openDialog(DIALOG.LIST)}>
                {t('add_to_list', 'Listeye ekle')}
              </MenuItem>
            )}
            <MenuItem icon={Scale} disabled={compare.isUnavailable} onSelect={compare.toggle}>
              {compare.label}
            </MenuItem>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <Suspense fallback={null}>
        {dialog === DIALOG.INFO && (
          <ListingInfoModal
            isOpen
            onClose={closeDialog}
            listing={listing}
            displayPrice={displayPrice}
            isOwner={isOwner}
          />
        )}
        {dialog === DIALOG.OFFER && <MakeOfferModal isOpen onClose={closeDialog} listing={listing} />}
        {dialog === DIALOG.LIST && (
          <AddToListModal isOpen onClose={closeDialog} listingId={listing.id} listingTitle={listing.title} />
        )}
      </Suspense>
    </>
  );
};

export default ListingCardMenu;
