import { useTranslation } from 'react-i18next';
import { formatCurrency } from '../../common/formatters.js';

const clampPercent = (value) => Math.min(Math.max(value, 0), 100);

/** Where the price stands between the cheapest and the most expensive similar listing. */
export default function AuraPriceAdvisorGauge({ min, max, avg, current, currency = 'TRY', status = 'Good Deal' }) {
  const { t } = useTranslation();
  const currentNum = Number(current);
  const minNum = Number(min);
  const maxNum = Number(max);
  const avgNum = avg == null ? NaN : Number(avg);

  if (isNaN(currentNum) || isNaN(minNum) || isNaN(maxNum)) return null;

  const range = maxNum - minNum;
  const position = range > 0 ? clampPercent(((currentNum - minNum) / range) * 100) : 50;
  const formatPrice = (value) => formatCurrency(value, currency, { maximumFractionDigits: 0 });

  const verdict = status.toLowerCase();
  const isGoodDeal = ['good', 'iyi', 'fırsat'].some((word) => verdict.includes(word));
  const isHigh = ['high', 'yüksek', 'pahalı'].some((word) => verdict.includes(word));
  const label = isGoodDeal
    ? t('price_status_good', 'Uygun fiyat')
    : isHigh
      ? t('price_status_high', 'Yüksek fiyat')
      : t('price_status_fair', 'Piyasa fiyatı');

  return (
    <div className="max-w-md py-1 tabular-nums">
      {/* Shifted by its own share of the width, so the label stays inside the line at both ends. */}
      <p
        className="relative w-max text-base font-bold text-text-primary"
        style={{ left: `${position}%`, transform: `translateX(-${position}%)` }}
      >
        <span className="sr-only">{t('this_listing', 'Bu İlan')}: </span>
        {formatPrice(currentNum)} <span className="text-sm font-medium text-text-tertiary">{label}</span>
      </p>
      <div className="relative mt-2 h-1.5 rounded-full bg-secondary-300" aria-hidden>
        <span
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-background-primary bg-text-primary"
          style={{ left: `${position}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between gap-3 text-sm text-text-tertiary">
        <span>
          <span className="sr-only">{t('lowest', 'En Düşük')}: </span>
          {formatPrice(minNum)}
        </span>
        {!isNaN(avgNum) && (
          <span>
            {t('average', 'Ortalama')} {formatPrice(avgNum)}
          </span>
        )}
        <span>
          <span className="sr-only">{t('highest', 'En Yüksek')}: </span>
          {formatPrice(maxNum)}
        </span>
      </div>
    </div>
  );
}
