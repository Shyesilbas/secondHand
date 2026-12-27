import { useTranslation } from 'react-i18next';
import { ArrowRight, Check, Minus, Plus } from 'lucide-react';
import { Alert, Button, IconButton } from '../../../common/components/ui/index.js';
import { formatCurrency } from '../../../common/formatters.js';
import { PRESET_DURATIONS } from '../../showcaseDurations.js';
import PurchaseListingStrip from './PurchaseListingStrip.jsx';

/** Step 1: how many days, with the price of each option. */
export const DurationStep = ({ purchase, title, isExtension }) => {
  const { t } = useTranslation();
  const { days, setDays, clampDays, maxDays, handleDaysChange, quoteByDays, pricing, isQuoteError } = purchase;
  return (
    <div className="space-y-6">
      <PurchaseListingStrip listing={purchase.listing} title={title} isExtension={isExtension} />

      {/* Duration Presets */}
      <fieldset>
        <div className="mb-2.5 flex items-center justify-between">
          <legend className="text-sm font-medium text-text-primary">
            {t('preset_showcase_packages', 'Hazır Vitrin Paketleri')}
          </legend>
          {pricing && (
            <span className="text-sm tabular-nums text-text-tertiary">
              {t('daily_price_with_vat', 'Günlük {{amount}} (KDV dahil)', {
                amount: formatCurrency(pricing.totalDailyCost, 'TRY'),
              })}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {PRESET_DURATIONS.map((opt) => {
            const isSelected = days === opt.days;
            const optionTotal = quoteByDays.get(opt.days)?.totalCost;

            return (
              <button
                key={opt.days}
                type="button"
                onClick={() => setDays(opt.days)}
                aria-pressed={isSelected}
                className={`relative flex flex-col justify-between rounded-lg border p-4 text-left transition-colors duration-150 focus-ring ${
                  isSelected
                    ? 'border-accent-teal ring-1 ring-accent-teal'
                    : 'border-border hover:border-card-border-hover'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-sm font-semibold tabular-nums text-text-primary">
                    {t('days_count', { count: opt.days, defaultValue: '{{count}} Gün' })}
                  </span>
                  {isSelected ? (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-teal text-white">
                      <Check className="h-3 w-3" strokeWidth={2} aria-hidden />
                    </span>
                  ) : opt.badge ? (
                    <span className="rounded-full bg-background-tertiary px-2 py-0.5 text-xs font-semibold text-text-secondary">
                      {opt.badgeKey ? t(opt.badgeKey, opt.badge) : opt.badge}
                    </span>
                  ) : null}
                </div>

                <div className="mt-3">
                  <span className="block text-lg font-bold tracking-tight tabular-nums text-text-primary">
                    {optionTotal != null ? formatCurrency(optionTotal, 'TRY') : '—'}
                  </span>
                  <span className="mt-0.5 block text-sm text-text-tertiary">
                    {opt.badge && isSelected ? t(opt.badgeKey, opt.badge) : t('vat_included', 'KDV dahil')}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <label htmlFor="showcase-days" className="block text-sm font-semibold text-text-primary">
            {t('custom_duration', 'Özel Süre Belirle')}
          </label>
          <p className="text-sm text-text-tertiary">
            {t('custom_duration_hint', '1 ile 30 gün arasında dilediğin süreyi seçebilirsin')}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <IconButton
            icon={Minus}
            label={t('decrease_days', 'Günü azalt')}
            variant="soft"
            size="lg"
            onClick={() => setDays((d) => clampDays(d - 1))}
            disabled={days <= 1}
          />

          <div className="flex h-11 items-center gap-1 rounded-md border border-border bg-background-primary px-3 focus-within:border-border-focus focus-within:ring-2 focus-within:ring-border-focus">
            <input
              id="showcase-days"
              type="number"
              min="1"
              max={maxDays}
              value={days}
              onChange={handleDaysChange}
              className="w-8 bg-transparent text-center text-sm font-semibold tabular-nums text-text-primary focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <span className="text-sm text-text-tertiary">{t('days_short', 'gün')}</span>
          </div>

          <IconButton
            icon={Plus}
            label={t('increase_days', 'Günü artır')}
            variant="soft"
            size="lg"
            onClick={() => setDays((d) => clampDays(d + 1))}
            disabled={maxDays != null && days >= maxDays}
          />
        </div>
      </div>

      {isQuoteError && <Alert message={t('showcase_quote_failed', 'Vitrin fiyatı alınamadı. Tekrar dene.')} />}
    </div>
  );
};

/** Total and the way on. */
export const DurationStepFooter = ({ purchase }) => {
  const { t } = useTranslation();
  const { totalCost, selectedQuote, setCurrentStep } = purchase;
  return (
    <>
      <div className="sm:mr-auto">
        <span className="block text-sm text-text-tertiary">{t('total_amount_to_pay', 'Toplam Ödenecek Tutar')}</span>
        <span className="text-2xl font-bold tracking-tight tabular-nums text-text-primary">
          {totalCost != null ? formatCurrency(totalCost, 'TRY') : '—'}
        </span>
      </div>
      <Button onClick={() => setCurrentStep(2)} disabled={!selectedQuote}>
        <span>{t('continue', 'Devam Et')}</span>
        <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden />
      </Button>
    </>
  );
};
