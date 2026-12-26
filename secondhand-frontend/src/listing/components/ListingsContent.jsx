import { useTranslation } from "react-i18next";
import React from 'react';
import ListingGrid from './ListingGrid.jsx';
import Pagination from '../../common/components/ui/Pagination.jsx';
import FilterStatus from './FilterStatus.jsx';
import ListingsSkeleton from './ListingsSkeleton.jsx';
import { EmptyState, ErrorState } from '../../common/components/ui/index.js';
import { PackageSearch } from 'lucide-react';

const ListingsContent = React.memo(({
  isLoading,
  listings,
  error,
  onRetry,
  totalPages,
  currentPage,
  onPageChange,
  totalElements,
  filters,
  getListingTypeLabel,
  onResetFilters,
  updateFilters,
  hasActiveFilters = false,
  onListingChanged,
  isSelectable = false,
  selectedIds = new Set(),
  onToggleSelect = null,
  sortable = true
}) => {
  const { t } = useTranslation();
  const hasSearch = Boolean(filters?.title);
  const categoryLabel = getListingTypeLabel?.(filters?.listingType) || '';

  // w-full: this sits in a flex column, where mx-auto alone would shrink it to its content.
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-12 pt-6 sm:px-6 lg:px-8 min-h-[60vh]">
      {!isLoading && (
        <FilterStatus
          totalElements={totalElements}
          filters={filters}
          onResetFilters={onResetFilters}
          updateFilters={updateFilters}
          hasActiveFilters={hasActiveFilters}
          sortable={sortable}
          trailing={totalPages > 1 ? (
            <Pagination variant="compact" page={currentPage || 0} totalPages={totalPages} onPageChange={onPageChange} />
          ) : null}
        />
      )}

      {isLoading ? (
        <ListingsSkeleton />
      ) : error ? (
        <ErrorState title={t('listings_did_not_load', 'İlanlar yüklenemedi')} description={error} onRetry={onRetry} />
      ) : listings.length === 0 ? (
        <div className="flex items-center justify-center min-h-80 py-12">
          <div className="max-w-md w-full">
            <EmptyState
              icon={PackageSearch}
              title={
                hasSearch
                  ? t("no_results_found", "Sonuç bulunamadı")
                  : hasActiveFilters
                    ? t("no_matching_listings_title", "Eşleşen ilan bulunamadı")
                    : t("nothing_here_yet", "Henüz ilan bulunmuyor")
              }
              description={
                hasSearch
                  ? t("try_different_keywords", "Farklı anahtar kelimeler deneyebilir veya filtreleri temizleyebilirsiniz.")
                  : hasActiveFilters
                    ? t("try_adjusting_filters", "Seçili filtrelere uygun ilan bulunamadı. Filtreleri temizleyerek veya kriterlerinizi genişleterek tekrar deneyebilirsiniz.")
                    : categoryLabel
                      ? t("no_listings_in_category", {
                        defaultValue: `${categoryLabel} kategorisinde şu anda aktif ilan bulunmuyor.`
                      })
                      : t("no_listings_available", "Şu anda listelenen aktif ilan bulunmuyor.")
              }
              primaryAction={
                (hasActiveFilters || hasSearch) && onResetFilters
                  ? {
                    label: t("clear_filters", "Filtreleri Temizle"),
                    onClick: onResetFilters
                  }
                  : undefined
              }
              className="w-full"
            />
          </div>
        </div>
      ) : (
        <ListingGrid
          listings={listings}
          isLoading={isLoading}
          onDeleted={onListingChanged}
          isSelectable={isSelectable}
          selectedIds={selectedIds}
          onSelectToggle={onToggleSelect}
        />
      )}

      {!isLoading && totalPages > 1 && (
        <Pagination className="mt-10" page={currentPage || 0} totalPages={totalPages || 0} onPageChange={onPageChange} />
      )}
    </div>
  );
});

export default ListingsContent;