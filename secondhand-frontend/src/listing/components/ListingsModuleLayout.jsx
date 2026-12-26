import { useTranslation } from 'react-i18next';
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

 return (
 <div className="min-h-screen bg-background-page lg:flex lg:items-start">
 <FilterSidebar
 mode={mode}
 isOpen={engine.showFilterSidebar}
 onClose={engine.closeFilterSidebar}
 filters={engine.filters}
 onFiltersChange={engine.updateFilters}
 onReset={engine.resetFilters}
 selectedCategory={engine.selectedCategory}
 onCategoryChange={engine.onCategoryChange}
 selectedStatus={engine.mine?.status || null}
 onStatusChange={engine.mine?.setStatus}
 />

 <div className="flex min-w-0 flex-1 flex-col">
 <ListingsNavigation
 totalElements={engine.totalElements}
 selectedCategory={engine.selectedCategory}
 filters={engine.filters}
 getListingTypeLabel={getListingTypeLabel}
 hasActiveFilters={engine.hasActiveFilters}
 onToggleFilterSidebar={engine.toggleFilterSidebar}
 engineSearch={engine.search}
 showTotal={!engine.isLoading && !engine.error}
 title={title || (mode === 'mine' ? t('my_listings', 'İlanlarım') : t('browse_listings', 'İlanlara Gözat'))}
 extraActions={extraActions}
 topSlot={topSlot}
 >
 <ListingsContent
 isLoading={engine.isLoading}
 listings={engine.listings}
 error={engine.error}
 onRetry={engine.refresh}
 totalPages={engine.totalPages}
 currentPage={engine.currentPage}
 onPageChange={engine.handlePageChange}
 totalElements={engine.totalElements}
 filters={engine.filters}
 getListingTypeLabel={getListingTypeLabel}
 onResetFilters={engine.resetFilters}
 updateFilters={engine.updateFilters}
 hasActiveFilters={engine.hasActiveFilters}
 onListingChanged={engine.refresh}
 isSelectable={isSelectable}
 selectedIds={selectedIds}
 onToggleSelect={onToggleSelect}
 sortable={mode !== 'mine'}
 />
 </ListingsNavigation>
 </div>
 </div>
 );
};

export default ListingsModuleLayout;

