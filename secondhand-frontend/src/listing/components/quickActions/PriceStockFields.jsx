import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { IconButton } from '../../../common/components/ui/index.js';
import { PriceInput } from '../../../common/components/ui/PriceInput.jsx';
import { formatCurrency } from '../../../common/formatters.js';
import { MIN_QUANTITY } from '../../hooks/useListingQuickSave.js';

const DISCOUNT_STEPS = [5, 10, 15];

/** Price with quick discounts, and stock; `form` is the result of `useListingQuickSave`. */
const PriceStockFields = ({ form, currency }) => {
  const { t } = useTranslation();
  const {
    showQty,
    baseline,
    priceVal,
    setPriceVal,
    priceDirty,
    priceValid,
    qty,
    qtyText,
    setQtyText,
    qtyDirty,
    qtyValid,
    changeQty,
    save,
  } = form;

  const priceChangePct =
    priceDirty && priceValid && baseline.price > 0
      ? Math.round(((priceVal - baseline.price) / baseline.price) * 100)
      : null;

  const discountedPrice = (pct) => Math.round(baseline.price * (1 - pct / 100));

  return (
    <section className="space-y-4">
      <h3 className="text-base font-bold tracking-tight text-text-primary">{t('price_and_stock', 'Fiyat ve stok')}</h3>
      <div className={`grid grid-cols-1 gap-5 ${showQty ? 'sm:grid-cols-2' : ''}`}>
        <div className="space-y-2">
          <label htmlFor="quick-price" className="block text-sm font-semibold text-text-primary">
            {t('price', 'Fiyat')} <span className="font-normal text-text-tertiary">({currency})</span>
          </label>
          <PriceInput
            id="quick-price"
            value={priceVal}
            onChange={(n) => setPriceVal(n ?? 0)}
            onKeyDown={(e) => e.key === 'Enter' && save()}
            aria-invalid={priceDirty && !priceValid}
            className="h-11 rounded-md border-border bg-background-primary tabular-nums text-text-primary"
          />
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label={t('quick_discount', 'Hızlı indirim')}
          >
            {DISCOUNT_STEPS.map((pct) => {
              const target = discountedPrice(pct);
              const selected = priceVal === target;
              return (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setPriceVal(selected ? baseline.price : target)}
                  aria-pressed={selected}
                  className={`h-9 rounded-full px-3.5 text-sm font-semibold tabular-nums transition-colors duration-150 focus-ring ${
                    selected
                      ? 'bg-text-primary text-background-primary'
                      : 'bg-background-tertiary text-text-secondary hover:bg-secondary-200 hover:text-text-primary'
                  }`}
                >
                  −%{pct}
                </button>
              );
            })}
          </div>
          {priceDirty && priceValid ? (
            <p className="text-sm tabular-nums text-text-secondary">
              <span className="text-text-muted line-through">{formatCurrency(baseline.price, currency)}</span>
              {' → '}
              <span className="font-medium text-text-primary">{formatCurrency(priceVal, currency)}</span>
              {priceChangePct ? (
                <span className={priceChangePct < 0 ? 'text-status-success-text' : 'text-text-tertiary'}>
                  {' '}
                  ({priceChangePct > 0 ? '+' : '−'}%{Math.abs(priceChangePct)})
                </span>
              ) : null}
            </p>
          ) : priceDirty ? (
            <p className="text-sm text-status-error-text">{t('invalid_price', 'Geçerli bir fiyat gir.')}</p>
          ) : null}
        </div>

        {showQty && (
          <div className="space-y-2">
            <label htmlFor="quick-qty" className="block text-sm font-semibold text-text-primary">
              {t('stock_quantity', 'Stok adedi')}
            </label>
            <div className="flex items-center gap-2">
              <IconButton
                icon={Minus}
                label={t('decrease_stock', 'Stoğu azalt')}
                variant="soft"
                size="lg"
                onClick={() => changeQty(-1)}
                disabled={qty != null && qty <= MIN_QUANTITY}
              />
              <input
                id="quick-qty"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={qtyText}
                onChange={(e) => setQtyText(e.target.value.replace(/\D/g, ''))}
                onKeyDown={(e) => e.key === 'Enter' && save()}
                aria-invalid={qtyDirty && !qtyValid}
                className="h-11 w-full min-w-0 rounded-md border border-border bg-background-primary px-3 text-center text-sm font-semibold tabular-nums text-text-primary transition-colors hover:border-card-border-hover focus:border-border-focus focus:outline-none focus:ring-2 focus:ring-border-focus"
              />
              <IconButton
                icon={Plus}
                label={t('increase_stock', 'Stoğu artır')}
                variant="soft"
                size="lg"
                onClick={() => changeQty(1)}
              />
            </div>
            <p className={`text-sm ${qtyDirty && !qtyValid ? 'text-status-error-text' : 'text-text-tertiary'}`}>
              {t('stock_min_hint', { defaultValue: 'En az {{min}} adet olmalı.', min: MIN_QUANTITY })}
            </p>
          </div>
        )}
      </div>
    </section>
  );
};

export default PriceStockFields;
