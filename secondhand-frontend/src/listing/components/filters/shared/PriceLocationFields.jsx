import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import EnumDropdown from '../../../../common/components/ui/EnumDropdown.jsx';
import { Loader2, Navigation } from 'lucide-react';
import Skeleton from '../../../../common/components/ui/Skeleton.jsx';
import { useQueryClient } from '@tanstack/react-query';
import { districtsQuery, useLocationOptions } from '../../../../common/hooks/useLocationOptions.js';
import { useAuthState } from '../../../../auth/AuthContext.jsx';
import { userService } from '../../../../user/services/userService.js';
import { inputNormal } from '../../../../common/components/forms/inputStyles.js';
import { logger } from '../../../../common/utils/logger.js';
const fieldLabel = 'mb-1.5 block text-sm font-medium text-text-secondary';

const LocationSelect = ({ label, value, onChange, options, loading, disabled }) =>
  loading ? (
    <Skeleton className="h-10 w-full" />
  ) : (
    <select
      aria-label={label}
      value={value ?? ''}
      onChange={onChange}
      disabled={disabled}
      className={`${inputNormal} disabled:cursor-not-allowed disabled:opacity-60`}
    >
      <option value="">{label}</option>
      {options.map((o) => (
        <option key={o.key} value={o.key}>
          {o.label}
        </option>
      ))}
    </select>
  );

const PriceLocationFields = ({ filters, onPriceChange, onInputChange }) => {
  const { t } = useTranslation();
  const minVal = filters.minPrice == null || filters.minPrice === '' ? '' : filters.minPrice;
  const maxVal = filters.maxPrice == null || filters.maxPrice === '' ? '' : filters.maxPrice;
  const { isAuthenticated } = useAuthState();
  const queryClient = useQueryClient();
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [nearMeError, setNearMeError] = useState('');
  const {
    cities,
    districts,
    neighborhoods,
    loadingCities,
    loadingDistricts,
    loadingNeighborhoods,
    error: locationError,
  } = useLocationOptions(filters.cityKey, filters.districtKey);
  const handleShowNearMe = async () => {
    if (!isAuthenticated) {
      setNearMeError(t('near_me_login', 'Adresini kullanmak için giriş yap.'));
      setTimeout(() => setNearMeError(''), 4000);
      return;
    }
    setLoadingLocation(true);
    setNearMeError('');
    try {
      const addresses = await userService.getAddresses();
      if (!addresses || addresses.length === 0) {
        setNearMeError(t('near_me_no_address', 'Kayıtlı adresin yok. Profilinden bir adres ekleyebilirsin.'));
        setTimeout(() => setNearMeError(''), 4000);
        return;
      }
      const myAddress = addresses.find((a) => a.mainAddress) || addresses[0];

      // 1. Resolve and set city
      const cityLabel = cities.find((c) => c.key === myAddress.cityKey)?.label || myAddress.city || '';
      onInputChange('cityKey', myAddress.cityKey || '');
      onInputChange('city', cityLabel);

      // 2. Fetch and resolve district
      if (myAddress.cityKey && myAddress.districtKey) {
        const districtsData = await queryClient.fetchQuery(districtsQuery(myAddress.cityKey));
        const distLabel = districtsData?.find((d) => d.key === myAddress.districtKey)?.label || '';
        onInputChange('districtKey', myAddress.districtKey);
        onInputChange('district', distLabel);

        // 3. Fetch and resolve neighborhood
        if (myAddress.neighborhoodKey) {
          onInputChange('neighborhoodKey', myAddress.neighborhoodKey);
        } else {
          onInputChange('neighborhoodKey', '');
        }
      } else {
        onInputChange('districtKey', '');
        onInputChange('district', '');
        onInputChange('neighborhoodKey', '');
      }
    } catch (err) {
      logger.error('Failed to auto-locate filters near user', err);
      setNearMeError(t('near_me_error', 'Adres bilgisi yüklenemedi. Tekrar dene.'));
      setTimeout(() => setNearMeError(''), 4000);
    } finally {
      setLoadingLocation(false);
    }
  };

  const handleCityChange = (e) => {
    const key = e.target.value;
    const selectedCity = cities.find((c) => c.key === key);
    const label = selectedCity ? selectedCity.label : '';
    onInputChange('cityKey', key);
    onInputChange('city', label);

    // Clear dependents
    onInputChange('districtKey', '');
    onInputChange('district', '');
    onInputChange('neighborhoodKey', '');
  };
  const handleDistrictChange = (e) => {
    const key = e.target.value;
    const selectedDist = districts.find((d) => d.key === key);
    const label = selectedDist ? selectedDist.label : '';
    onInputChange('districtKey', key);
    onInputChange('district', label);

    // Clear dependent
    onInputChange('neighborhoodKey', '');
  };
  const handleNeighborhoodChange = (e) => {
    const key = e.target.value;
    onInputChange('neighborhoodKey', key);
  };
  return (
    <div className="space-y-5">
      <div>
        <span className={fieldLabel}>{t('price_range')}</span>
        <div className="flex items-center gap-2">
          <input
            type="number"
            inputMode="decimal"
            value={minVal}
            onChange={(e) => onPriceChange('minPrice', e.target.value)}
            placeholder={t('min')}
            aria-label={`${t('price_range')} ${t('min')}`}
            min="0"
            className={`${inputNormal} min-w-0 tabular-nums`}
          />
          <span className="text-text-muted" aria-hidden>
            –
          </span>
          <input
            type="number"
            inputMode="decimal"
            value={maxVal}
            onChange={(e) => onPriceChange('maxPrice', e.target.value)}
            placeholder={t('max')}
            aria-label={`${t('price_range')} ${t('max')}`}
            min="0"
            className={`${inputNormal} min-w-0 tabular-nums`}
          />
        </div>
      </div>
      <EnumDropdown
        label={t('currency')}
        enumKey="currencies"
        value={filters.currency ?? ''}
        onChange={(v) => onInputChange('currency', v)}
        multiple={false}
        placeholder={t('any_currency')}
        className="w-full"
        usePortal={true}
      />
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-text-secondary">{t('location')}</span>
          <button
            type="button"
            onClick={handleShowNearMe}
            disabled={loadingLocation}
            className="inline-flex items-center gap-1.5 rounded text-sm font-medium text-text-link hover:underline disabled:opacity-50"
          >
            {loadingLocation ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} aria-hidden />
            ) : (
              <Navigation className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            )}
            {t('use_my_address', 'Adresimi kullan')}
          </button>
        </div>
        {(nearMeError || locationError) && (
          <p role="alert" className="text-sm text-status-error-text">
            {nearMeError || locationError}
          </p>
        )}
        <LocationSelect
          label={t('select_city_i_l')}
          value={filters.cityKey}
          onChange={handleCityChange}
          options={cities}
          loading={loadingCities}
        />
        <LocationSelect
          label={t('select_district_i_l_e')}
          value={filters.districtKey}
          onChange={handleDistrictChange}
          options={districts}
          loading={loadingDistricts}
          disabled={!filters.cityKey}
        />
        <LocationSelect
          label={t('select_neighborhood_mahalle')}
          value={filters.neighborhoodKey}
          onChange={handleNeighborhoodChange}
          options={neighborhoods}
          loading={loadingNeighborhoods}
          disabled={!filters.districtKey}
        />
      </div>
    </div>
  );
};
export default PriceLocationFields;
