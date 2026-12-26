import { useTranslation } from "react-i18next";
import { useState, useEffect, useCallback } from "react";
import { useEnums } from "../../common/hooks/useEnums.js";
import { X, RotateCcw } from "lucide-react";
import Skeleton from "../../common/components/ui/Skeleton.jsx";
import { useEscapeKey } from "../../common/hooks/useEscapeKey.js";
import PriceLocationFields from "./filters/shared/PriceLocationFields.jsx";
import FilterRenderer from "./filters/FilterRenderer.jsx";
import { getListingConfig } from "../config/listingConfig.js";
import { getDefaultFiltersForType } from "../hooks/utils/filterDefaults.js";
import { LISTING_STATUSES } from "../types/index.js";
import Tabs from '../../common/components/ui/Tabs.jsx';
import { Chip } from '../../common/components/forms/FormPrimitives.jsx';
import { buttonClasses } from '../../common/components/ui/Button.jsx';

// Below `lg` a drawer over the page; from `lg` up a column that sticks under the header and, on the browse page, the
// category bar.
const PANEL = 'fixed left-0 top-0 z-50 flex h-dvh w-80 max-w-[calc(100vw-1.25rem)] flex-col border-r border-border-light bg-background-primary lg:sticky lg:z-30 lg:shrink-0';
const PANEL_OFFSET = {
  browse: 'lg:top-28 lg:h-below-categories',
  mine: 'lg:top-16 lg:h-below-header',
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
  selectedCategory,
  onCategoryChange,
  selectedStatus,
  onStatusChange
}) => {
  const {
    t
  } = useTranslation();
  const {
    enums,
    getListingTypeLabel,
    isLoading: enumsLoading
  } = useEnums();
  const [localFilters, setLocalFilters] = useState(filters);
  const [mineActiveTab, setMineActiveTab] = useState('category');
  useEscapeKey(onClose, isOpen);
  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);
  const handleInputChange = useCallback((field, value) => {
    setLocalFilters(prev => ({
      ...prev,
      [field]: value
    }));
  }, []);
  const handleCategoryChange = useCallback(category => {
    onCategoryChange(category);
  }, [onCategoryChange]);
  const handleStatusChange = useCallback(status => {
    const next = status === selectedStatus ? null : status;
    onStatusChange?.(next);
  }, [selectedStatus, onStatusChange]);
  const handleReset = useCallback(() => {
    setLocalFilters(getDefaultFiltersForType(selectedCategory));
    onReset();
  }, [onReset, selectedCategory]);
  const handleApplyFilters = useCallback(() => {
    if (mode === 'mine') return;
    // Page and search term are not edited here; the URL holds their current values.
    const { page: _page, title: _title, ...rest } = localFilters || {};
    onFiltersChange(rest);
    // Below `lg` the drawer covers the results it has just changed; from `lg` up it is docked beside them.
    if (!window.matchMedia('(min-width: 1024px)').matches) onClose();
  }, [localFilters, mode, onClose, onFiltersChange]);
  const listingConfig = getListingConfig(selectedCategory);
  const filterConfig = listingConfig?.filterConfig;

  // In browse mode, hide category selector if a category is already active
  const showCategorySelector = mode === 'browse' && !selectedCategory;
  if (enumsLoading) {
    return isOpen ? <>
      <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onClose} />
      <aside className={`${PANEL} ${PANEL_OFFSET[mode]} gap-3 p-4`} aria-busy="true" aria-label={t("loading_filters")}>
        {['a', 'b', 'c', 'd'].map(k => <Skeleton key={k} className="h-10 w-full" />)}
      </aside>
    </> : null;
  }
  return <>
    {isOpen && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onClose} />}
    <aside className={`${PANEL} ${PANEL_OFFSET[mode]} shadow-md transition-[transform,visibility] duration-300 ease-out lg:shadow-none ${isOpen ? 'translate-x-0' : 'invisible -translate-x-full lg:hidden'}`} aria-labelledby="listing-filters-title">
      {/* Header */}
      <header className="flex-shrink-0 border-b border-border-light bg-background-primary px-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="min-w-0">
              <h2 id="listing-filters-title" className="text-lg font-semibold text-text-primary truncate tracking-tight">{t("filters")}</h2>
              <p className="text-sm text-text-tertiary">{t("refine_listings_then_apply")}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="shrink-0 rounded border border-transparent p-2 text-text-muted transition-colors hover:bg-background-tertiary hover:text-text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-border-focus lg:hidden" aria-label={t("close_filters")}>
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>
      </header>

      {/* Scrollable */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5">
        <div className="flex flex-col gap-5">
          {mode === 'mine' ? (/* Mine mode: tabs for category/status */
            <div>
              <Tabs
                fullWidth
                className="mb-3"
                ariaLabel={t('filters')}
                activeKey={mineActiveTab}
                onChange={setMineActiveTab}
                items={[
                  { key: 'category', label: t('category', 'Kategori') },
                  { key: 'status', label: t('status', 'Durum') },
                ]}
              />
              <div className="space-y-1">
                {mineActiveTab === 'category' && <>
                  <OptionRow label={t("all_categories")} active={selectedCategory === null} onClick={() => handleCategoryChange(null)} />
                  {(enums?.listingTypes || []).map(type => <OptionRow key={type.value} label={getListingTypeLabel(type.value)} active={selectedCategory === type.value} onClick={() => handleCategoryChange(type.value)} />)}
                </>}
                {mineActiveTab === 'status' && <>
                  <OptionRow label={t("all_statuses")} active={selectedStatus === null} onClick={() => handleStatusChange(null)} />
                  {LISTING_STATUSES.map(s => <OptionRow key={s.value} label={t(s.labelKey, s.label)} active={selectedStatus === s.value} onClick={() => handleStatusChange(s.value)} />)}
                </>}
              </div>
            </div>) : <>
            {/* Category — only when no category is pre-selected */}
            {showCategorySelector && <FilterSection title={t("category")} description={t("filter_category_desc", "Filtreleri özelleştirmek için bir ilan türü seçin")}>
              <div className="flex flex-wrap gap-1.5">
                <Chip selected={!selectedCategory} onClick={() => onCategoryChange(null)}>{t("all")}</Chip>
                {(enums?.listingTypes || []).map(item => {
                  const Icon = getListingConfig(item.value)?.icon;
                  return <Chip key={item.value} selected={selectedCategory === item.value} onClick={() => onCategoryChange(item.value)}>
                    {Icon && <Icon className="h-4 w-4" strokeWidth={1.5} aria-hidden />}
                    {getListingTypeLabel(item.value)}
                  </Chip>;
                })}
              </div>
            </FilterSection>}

            {/* Active category label (when category is locked) */}
            {selectedCategory && <div className="flex items-center justify-between gap-3">
              <span className="text-base font-semibold text-text-primary">
                {getListingTypeLabel(selectedCategory) || selectedCategory}
              </span>
              <button type="button" onClick={() => onCategoryChange(null)} className="rounded text-sm font-medium text-text-link hover:underline">{t("change")}</button>
            </div>}

            <FilterSection title={t("budget_location")} description={t("filter_budget_desc", "Fiyat aralığı ve il / ilçe")}>
              <PriceLocationFields filters={localFilters} onPriceChange={handleInputChange} onInputChange={handleInputChange} />
            </FilterSection>

            {/* Category-specific filters */}
            {selectedCategory && filterConfig && <FilterSection title={getListingTypeLabel(selectedCategory) || t('category')} description={t('filter_category_finetune', 'Bu kategoriye özel filtreler')}>
              <FilterRenderer config={filterConfig} filters={localFilters} onChange={handleInputChange} enums={enums} />
            </FilterSection>}

          </>}
        </div>
      </div>

      <footer className="flex-shrink-0 border-t border-border-light bg-background-primary px-4 py-3">
        <div className="flex gap-2">
          {mode !== 'mine' && <button type="button" onClick={handleApplyFilters} className={`${buttonClasses()} flex-1`}>{t("apply_filters")}</button>}
          <button type="button" onClick={handleReset} className={buttonClasses('secondary')}>
            <RotateCcw className="w-4 h-4 shrink-0" strokeWidth={1.5} />{t("reset")}</button>
        </div>
      </footer>
    </aside>
  </>;
};

/* ── Sub-components ── */

const FilterSection = ({
  title,
  description,
  children
}) => <section className="border-b border-border-light pb-5 last:border-b-0 last:pb-0">
    <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
    {description ? <p className="mt-0.5 text-sm text-text-tertiary">{description}</p> : null}
    <div className="mt-3">{children}</div>
  </section>;
const OptionRow = ({
  label,
  active,
  onClick
}) => <button type="button" onClick={onClick} aria-pressed={active} className={`w-full rounded px-3 py-2.5 text-left text-sm font-medium transition-colors ${active ? 'bg-accent-teal-50 text-accent-teal-800' : 'text-text-secondary hover:bg-background-secondary hover:text-text-primary'}`}>
    {label}
  </button>;
export default FilterSidebar;