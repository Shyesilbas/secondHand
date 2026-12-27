import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, HandCoins, List, MoreHorizontal, Scale } from 'lucide-react';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { Menu, MenuItem } from '../../common/components/ui/Menu.jsx';
import { useCompareToggle } from '../../comparison/hooks/useCompareToggle.js';

const ListingInfoModal = lazy(() => import('./ListingInfoModal.jsx'));
const MakeOfferModal = lazy(() => import('../../offer/components/MakeOfferModal.jsx'));
const AddToListModal = lazy(() => import('../../favoritelist/components/AddToListModal.jsx'));

const DIALOG = { INFO: 'info', OFFER: 'offer', LIST: 'list' };

/** The card actions that are used less often: offer, list, comparison and quick view. */
const ListingCardMenu = ({ listing, displayPrice, isOwner, canMakeOffer, className = '' }) => {
  const { t } = useTranslation();
  const { user } = useAuthState();
  const compare = useCompareToggle(listing);
  const [dialog, setDialog] = useState(null);
  const closeDialog = () => setDialog(null);

  return (
    <>
      <Menu
        className="min-w-52"
        trigger={
          <button type="button" className={className} aria-label={t('listing_card_menu', 'Diğer işlemler')}>
            <MoreHorizontal className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          </button>
        }
      >
        <MenuItem icon={Eye} opensDialog onSelect={() => setDialog(DIALOG.INFO)}>
          {t('quick_view', 'Hızlı Bakış')}
        </MenuItem>
        {canMakeOffer && (
          <MenuItem icon={HandCoins} opensDialog onSelect={() => setDialog(DIALOG.OFFER)}>
            {t('make_offer', 'Teklif Ver')}
          </MenuItem>
        )}
        {user && (
          <MenuItem icon={List} opensDialog onSelect={() => setDialog(DIALOG.LIST)}>
            {t('add_to_list', 'Listeye ekle')}
          </MenuItem>
        )}
        <MenuItem icon={Scale} disabled={compare.isUnavailable} onSelect={compare.toggle}>
          {compare.label}
        </MenuItem>
      </Menu>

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
