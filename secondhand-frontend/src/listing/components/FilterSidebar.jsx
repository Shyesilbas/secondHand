import { useTranslation } from 'react-i18next';
import { useState, useEffect, useCallback } from 'react';
import { useEnums } from '../../common/hooks/useEnums.js';
import { X } from 'lucide-react';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import { useEscapeKey } from '../../common/hooks/useEscapeKey.js';
import PriceLocationFields from './filters/shared/PriceLocationFields.jsx';
import FilterRenderer from './filters/FilterRenderer.jsx';
import { getListingConfig } from '../config/listingConfig.js';
import { getDefaultFiltersForType } from '../hooks/utils/filterDefaults.js';
import { LISTING_STATUSES } from '../types/index.js';
import Button from '../../common/components/ui/Button.jsx';

// Below `lg` a drawer over the page. From `lg` up a plain column beside the results that is always visible and sticks
// under the header and, on the browse page, the category bar.
const PANEL =
  'fixed left-0 top-0 z-50 flex h-dvh w-80 max-w-[calc(100vw-1.25rem)] flex-col bg-background-page lg:visible lg:sticky lg:z-auto lg:h-auto lg:w-56 lg:shrink-0 lg:translate-x-0 lg:pb-6';
const PANEL_OFFSET = {
  browse: 'lg:top-28 lg:max-h-below-categories',
  mine: 'lg:top-16 lg:max-h-below-header',
};

/**
 * browse mode: local draft filters applied on "Apply Filters" click.
 * mine mode: category + status selections fire immediately (no draft needed).
 */
const FilterSidebar = ({
  mode = 'browse',
  isOpen,
  onClose,
  filters,
  onFiltersChange,
  onReset,
  hasActiveFilters = false,
  selectedCategory,
  onCategoryChange,
  selectedStatus,
  onStatusChange,
}) => {
  const { t } = useTranslation();
  const { enums, getListingTypeLabel, isLoading: enumsLoading } = useEnums();
  const [localFilters, setLocalFilters] = useState(filters);
  useEscapeKey(onClose, isOpen);
  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);
  const handleInputChange = useCallback((field, value) => {
    setLocalFilters((prev) => ({
      ...prev,
      [field]: value,
    }));
  }, []);
  const handleCategoryChange = useCallback(
    (category) => {
      onCategoryChange(category);
    },
    [onCategoryChange],
  );
  const handleStatusChange = useCallback(
    (status) => {
      const next = status === selectedStatus ? null : status;
      onStatusChange?.(next);
    },
    [selectedStatus, onStatusChange],
  );
  const handleReset = useCallback(() => {
    setLocalFilters(getDefaultFiltersForType(selectedCategory));
    onReset();
  }, [onReset, selectedCategory]);
  const handleApplyFilters = useCallback(() => {
    if (mode === 'mine') return;
    // Page and search term are not edited here; the URL holds their current values.
    const { page: _page, title: _title, ...rest } = localFilters || {};
    onFiltersChange(rest);
    // Below `lg` the drawer covers the results it has just changed; from `lg` up closing it changes nothing.
    onClose();
  }, [localFilters, mode, onClose, onFiltersChange]);
  const listingConfig = getListingConfig(selectedCategory);
  const filterConfig = listingConfig?.filterConfig;

  const panelState = isOpen ? 'translate-x-0 shadow-md lg:shadow-none' : 'invisible -translate-x-full';
  const overlay = isOpen ? <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onClose} /> : null;

  if (enumsLoading) {
    return (
      <>
        {overlay}
        <aside
          className={`${PANEL} ${PANEL_OFFSET[mode]} ${panelState} gap-3 p-4 lg:p-0`}
          aria-busy="true"
          aria-label={t('loading_filters')}
        >
          {['a', 'b', 'c', 'd', 'e', 'f'].map((k) => (
            <Skeleton key={k} className="h-8 w-full" />
          ))}
        </aside>
      </>
    );
  }

  const categoryList = (
    <FilterSection title={t('category')}>
      <OptionRow label={t('all_categories')} active={!selectedCategory} onClick={() => handleCategoryChange(null)} />
      {(enums?.listingTypes || []).map((type) => (
        <OptionRow
          key={type.value}
          label={getListingTypeLabel(type.value)}
          active={selectedCategory === type.value}
          onClick={() => handleCategoryChange(type.value)}
        />
      ))}
    </FilterSection>
  );

  return (
    <>
      {overlay}
      <aside
        className={`${PANEL} ${PANEL_OFFSET[mode]} ${panelState} transition-[transform,visibility] duration-300 ease-out motion-reduce:transition-none lg:transition-none`}
        aria-labelledby="listing-filters-title"
      >
        <header className="flex shrink-0 items-center justify-between gap-2 px-4 py-4 lg:sr-only">
          <h2 id="listing-filters-title" className="text-xl font-semibold tracking-tight text-text-primary">
            {t('filters')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-text-tertiary transition-colors hover:bg-background-tertiary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus lg:hidden"
            aria-label={t('close_filters')}
          >
            <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          </button>
        </header>

        {/* The inner padding leaves room for focus rings, which the scroll container would cut off. */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 lg:-ml-1 lg:pl-1 lg:pr-3">
          {mode === 'mine' ? (
            <>
              <FilterSection title={t('status', 'Durum')}>
                <OptionRow
                  label={t('all_statuses')}
                  active={selectedStatus === null}
                  onClick={() => handleStatusChange(null)}
                />
                {LISTING_STATUSES.map((s) => (
                  <OptionRow
                    key={s.value}
                    label={t(s.labelKey, s.label)}
                    active={selectedStatus === s.value}
                    onClick={() => handleStatusChange(s.value)}
                  />
                ))}
              </FilterSection>
              {categoryList}
            </>
          ) : (
            <>
              {categoryList}
              <FilterSection title={t('budget_location')}>
                <PriceLocationFields
                  filters={localFilters}
                  onPriceChange={handleInputChange}
                  onInputChange={handleInputChange}
                />
              </FilterSection>
              {selectedCategory && filterConfig && (
                <FilterSection title={t('specifications', 'Özellikler')}>
                  <FilterRenderer
                    config={filterConfig}
                    filters={localFilters}
                    onChange={handleInputChange}
                    enums={enums}
                  />
                </FilterSection>
              )}
            </>
          )}
        </div>

        {(mode !== 'mine' || hasActiveFilters) && (
          <footer className="flex shrink-0 flex-wrap gap-2 border-t border-border-light px-4 py-4 lg:px-0 lg:pb-0">
            {mode !== 'mine' && (
              <Button onClick={handleApplyFilters} className="flex-1 whitespace-nowrap">
                {t('apply_filters')}
              </Button>
            )}
            {(mode === 'mine' || hasActiveFilters) && (
              <Button variant="ghost" onClick={handleReset} className="flex-1">
                {t('reset')}
              </Button>
            )}
          </footer>
        )}
      </aside>
    </>
  );
};

/* ── Sub-components ── */

const FilterSection = ({ title, children }) => (
  <section className="border-t border-border-light py-5 first:border-t-0 first:pt-0 lg:first:border-t lg:first:pt-5">
    <h3 className="mb-2.5 text-base font-bold text-text-primary">{title}</h3>
    {children}
  </section>
);

const OptionRow = ({ label, active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`block w-full rounded py-2 text-left text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus lg:py-1.5 ${active ? 'font-bold text-text-primary' : 'text-text-tertiary hover:text-text-primary'}`}
  >
    {label}
  </button>
);
export default FilterSidebar;
