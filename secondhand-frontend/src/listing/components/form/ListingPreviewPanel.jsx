import { useTranslation } from 'react-i18next';
import { ImageIcon, MapPin } from 'lucide-react';
import { formatCurrency, parsePrice } from '../../../common/formatters.js';

/** Panel beside the form: the listing as buyers will see it, filled while the seller types. */
const ListingPreviewPanel = ({ title, formData, previousPrice, photoStep, children }) => {
  const { t } = useTranslation();
  const price = parsePrice(formData.price);
  const place = [formData.district, formData.city].filter(Boolean).join(', ');
  const later = photoStep
    ? {
        photo: t('preview_photo_later', { defaultValue: 'Fotoğraf {{step}}. adımda', step: photoStep }),
        place: t('preview_place_later', { defaultValue: 'Konum {{step}}. adımda', step: photoStep }),
      }
    : { photo: t('preview_no_photo', 'Fotoğraf yok'), place: t('preview_no_place', 'Konum yok') };
  const priceChanged = previousPrice > 0 && price > 0 && Number(previousPrice) !== price;

  return (
    <div className="rounded-lg border border-border-light bg-background-primary p-6">
      <h2 className="text-lg font-semibold tracking-tight text-text-primary">{title}</h2>
      <div className="mt-4 flex aspect-square items-center justify-center overflow-hidden rounded-md bg-secondary-200">
        {formData.imageUrl ? (
          <img src={formData.imageUrl} alt="" className="h-full w-full object-contain" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-sm text-text-tertiary">
            <ImageIcon className="h-8 w-8" strokeWidth={1.5} aria-hidden />
            {later.photo}
          </span>
        )}
      </div>
      <p
        className={`mt-4 text-2xl font-bold tabular-nums tracking-tight ${price > 0 ? 'text-text-primary' : 'text-text-tertiary'}`}
      >
        {price > 0 ? formatCurrency(price, formData.currency) : t('price', 'Fiyat')}
      </p>
      {priceChanged && (
        <p className="text-sm text-text-secondary">
          {t('preview_price_before', {
            defaultValue: 'Şu anki fiyat {{price}}',
            price: formatCurrency(previousPrice, formData.currency),
          })}
        </p>
      )}
      <p
        className={`mt-1 line-clamp-2 break-words text-base font-semibold ${formData.title ? 'text-text-primary' : 'text-text-tertiary'}`}
      >
        {formData.title || t('listing_title', 'İlan Başlığı')}
      </p>
      <p className="mt-1.5 flex items-center gap-1.5 text-sm text-text-secondary">
        <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
        {place || later.place}
      </p>
      {children && <div className="mt-6 space-y-2.5">{children}</div>}
    </div>
  );
};

export default ListingPreviewPanel;
