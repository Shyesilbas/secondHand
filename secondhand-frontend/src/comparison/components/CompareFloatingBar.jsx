import { listingPricing } from '../../listing/utils/listingPricing.js';
import { useTranslation } from 'react-i18next';
import { memo } from 'react';
import { X, Image as ImageIcon } from 'lucide-react';
import Button from '../../common/components/ui/Button.jsx';
import { useComparison } from '../hooks/useComparison.js';
import { useEnums } from '../../common/hooks/useEnums.js';
import { formatCurrencyCompact } from '../../common/formatters.js';
const CompareFloatingBar = memo(() => {
  const { t } = useTranslation();
  const { items, category, itemCount, maxItems, removeFromComparison, clearComparison, openModal } = useComparison();
  const { getListingTypeLabel } = useEnums();
  if (itemCount === 0) return null;
  const canCompare = itemCount >= 2;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-4 pb-4">
      <div className="pointer-events-auto mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-3 rounded-lg bg-background-primary px-4 py-3 shadow-xl ring-1 ring-border-light motion-safe:animate-sheet-in">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-text-primary">
            {t('compare_category', {
              defaultValue: '{{category}} Karşılaştır',
              category: getListingTypeLabel(category),
            })}
          </p>
          <p className="text-sm tabular-nums text-text-tertiary">
            {canCompare ? `${itemCount} / ${maxItems}` : t('add_at_least_2_items')}
          </p>
        </div>

        <ul className="flex flex-1 items-center gap-2">
          {items.map((item) => (
            <li key={item.id} className="relative">
              <div
                className="flex h-12 w-12 items-center justify-center overflow-hidden rounded bg-secondary-200 text-text-muted"
                title={`${item.title} · ${formatCurrencyCompact(listingPricing(item).currentPrice, item.currency)}`}
              >
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" />
                ) : (
                  <ImageIcon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                )}
              </div>
              <button
                type="button"
                onClick={() => removeFromComparison(item.id)}
                aria-label={`${t('remove')}: ${item.title}`}
                className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-background-primary text-text-secondary shadow-md transition-colors hover:text-status-error-text focus-ring"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
              </button>
            </li>
          ))}
        </ul>

        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={clearComparison}>
            {t('clear_all')}
          </Button>
          <Button size="sm" onClick={openModal} disabled={!canCompare}>
            {t('compare')}
          </Button>
        </div>
      </div>
    </div>
  );
});
CompareFloatingBar.displayName = 'CompareFloatingBar';
export default CompareFloatingBar;
