import { useTranslation } from 'react-i18next';
import PageContainer from '../../common/components/layout/PageContainer.jsx';
import Pagination from '../../common/components/ui/Pagination.jsx';
import FilterStatus from './FilterStatus.jsx';
import FilterSidebar from './FilterSidebar.jsx';
import ListingsNavigation from './ListingsNavigation.jsx';
import ListingsContent from './ListingsContent.jsx';

const ListingsModuleLayout = ({
  mode = 'browse',
  engine,
  getListingTypeLabel,
  title,
  extraActions,
  topSlot,
  isSelectable = false,
  selectedIds = new Set(),
  onToggleSelect = null,
}) => {
  const { t } = useTranslation();

  if (!engine) return null;

  const categoryLabel = engine.selectedCategory ? getListingTypeLabel(engine.selectedCategory) : null;
  const pageTitle =
    mode === 'mine'
      ? title || t('my_listings', 'İlanlarım')
      : categoryLabel || title || t('all_listings', 'Tüm ilanlar');
  const showTotal = !engine.isLoading && !engine.error;

  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer>
        <ListingsNavigation
          title={pageTitle}
          totalElements={engine.totalElements}
          showTotal={showTotal}
          hasActiveFilters={engine.hasActiveFilters}
          onToggleFilterSidebar={engine.toggleFilterSidebar}
          engineSearch={engine.search}
          showSearch={mode === 'mine'}
          extraActions={extraActions}
          topSlot={topSlot}
          tools={
            <FilterStatus
              totalElements={engine.totalElements}
              filters={engine.filters}
              onResetFilters={engine.resetFilters}
              onClearSearch={mode === 'mine' ? null : engine.search?.clear}
              updateFilters={engine.updateFilters}
              sortable={mode !== 'mine'}
              trailing={
                engine.totalPages > 1 ? (
                  <Pagination
                    variant="compact"
                    page={engine.currentPage || 0}
                    totalPages={engine.totalPages}
                    onPageChange={engine.handlePageChange}
                    className="sm:ml-auto"
                  />
                ) : null
              }
            />
          }
        />

        <div className="lg:flex lg:items-start lg:gap-12">
          <FilterSidebar
            mode={mode}
            isOpen={engine.showFilterSidebar}
            onClose={engine.closeFilterSidebar}
            filters={engine.filters}
            onFiltersChange={engine.updateFilters}
            onReset={engine.resetFilters}
            hasActiveFilters={engine.hasActiveFilters}
            selectedCategory={engine.selectedCategory}
            onCategoryChange={engine.onCategoryChange}
            selectedStatus={engine.mine?.status || null}
            onStatusChange={engine.mine?.setStatus}
          />
          <ListingsContent
            isLoading={engine.isLoading}
            listings={engine.listings}
            error={engine.error}
            onRetry={engine.refresh}
            totalPages={engine.totalPages}
            currentPage={engine.currentPage}
            onPageChange={engine.handlePageChange}
            filters={engine.filters}
            getListingTypeLabel={getListingTypeLabel}
            onResetFilters={engine.resetFilters}
            hasActiveFilters={engine.hasActiveFilters}
            onListingChanged={engine.refresh}
            isSelectable={isSelectable}
            selectedIds={selectedIds}
            onToggleSelect={onToggleSelect}
          />
        </div>
      </PageContainer>
    </div>
  );
};

export default ListingsModuleLayout;
