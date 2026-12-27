import { useTranslation } from 'react-i18next';
import { Building2, Home, MapPin, Pencil, Trash2 } from 'lucide-react';
import { USER_ADDRESS_TYPES } from '../../userConstants.js';
import IconButton from '../../../common/components/ui/IconButton.jsx';

const formatNeighborhood = (neighborhoodKey) => {
  if (!neighborhoodKey) return '';
  return neighborhoodKey
    .split('_')
    .pop()
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const AddressCard = ({ address, onEdit, onDelete, onSelectAsMain }) => {
  const { t } = useTranslation();

  const getAddressTypeIcon = (type) => {
    switch (type) {
      case USER_ADDRESS_TYPES.HOME:
        return Home;
      case USER_ADDRESS_TYPES.WORK:
        return Building2;
      case USER_ADDRESS_TYPES.OTHER:
      default:
        return MapPin;
    }
  };

  const getAddressTypeLabel = (type) => {
    switch (type) {
      case USER_ADDRESS_TYPES.HOME:
        return t('home', 'Ev');
      case USER_ADDRESS_TYPES.WORK:
        return t('work', 'İş');
      case USER_ADDRESS_TYPES.OTHER:
      default:
        return t('other', 'Diğer');
    }
  };

  const Icon = getAddressTypeIcon(address.addressType);
  const neighborhoodLabel = formatNeighborhood(address.neighborhoodKey);
  const locationParts = [neighborhoodLabel, address.state || address.district, address.city].filter(Boolean);
  const postalCountry = [address.postalCode, address.country].filter(Boolean).join(', ');
  const typeLabel = getAddressTypeLabel(address.addressType);

  return (
    <div className="flex gap-4 py-5">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-text-secondary" strokeWidth={1.5} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold text-text-primary">
          {typeLabel}
          {address.mainAddress && (
            <span className="ml-2 text-sm font-medium text-text-tertiary">{t('main_address', 'Ana adres')}</span>
          )}
        </h3>
        <div className="mt-1 break-words text-base text-text-secondary">
          <p>{address.addressLine}</p>
          {locationParts.length > 0 && <p>{locationParts.join(', ')}</p>}
          {postalCountry && <p className="tabular-nums">{postalCountry}</p>}
        </div>
        {!address.mainAddress && (
          <button
            type="button"
            onClick={() => onSelectAsMain(address.id)}
            className="mt-1 min-h-10 rounded text-sm font-semibold text-text-link hover:text-text-linkHover focus-ring"
          >
            {t('set_main', 'Ana adres yap')}
          </button>
        )}
      </div>
      <div className="flex shrink-0">
        <IconButton
          icon={Pencil}
          label={`${typeLabel}: ${t('update_address', 'Adresi Güncelle')}`}
          onClick={() => onEdit(address)}
        />
        <IconButton
          icon={Trash2}
          label={`${typeLabel}: ${t('delete_address', 'Adresi Sil')}`}
          variant="danger"
          onClick={() => onDelete(address.id, address.addressType)}
        />
      </div>
    </div>
  );
};

export default AddressCard;
