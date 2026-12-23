import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import FilterSidebar from './FilterSidebar.jsx';
import ListingsNavigation from './ListingsNavigation.jsx';
import ListingsContent from './ListingsContent.jsx';

const ListingsModuleLayout = ({
 mode = 'browse',
 engine,
 getListingTypeLabel,
 onListingChanged,
 title,
 extraActions,
 topSlot,
 isSelectable = false,
 selectedIds = new Set(),
 onToggleSelect = null,
}) => {
 const { t } = useTranslation();
 const handleListingChanged = useCallback(() => {
 onListingChanged?.();
 engine?.refresh?.();
 }, [engine, onListingChanged]);

 if (!engine) return null;

 return (
 <div className="min-h-screen bg-background-page relative">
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

 <div className={`flex flex-col min-w-0 transition-[margin] duration-300 ${engine.showFilterSidebar ? 'lg:ml-80' : ''}`}>
 <ListingsNavigation
 totalElements={engine.totalElements}
 selectedCategory={engine.selectedCategory}
 filters={engine.filters}
 getListingTypeLabel={getListingTypeLabel}
 hasActiveFilters={engine.hasActiveFilters}
 onToggleFilterSidebar={engine.toggleFilterSidebar}
 engineSearch={engine.search}
 filteredListings={engine.filteredListings}
 title={title || (mode === 'mine' ? t('my_listings', 'İlanlarım') : t('browse_listings', 'İlanlara Gözat'))}
 extraActions={extraActions}
 topSlot={topSlot}
 >
 {({ filteredListings, searchTerm, searchMode }) => (
 <ListingsContent
 isLoading={engine.isLoading}
 filteredListings={filteredListings}
 error={engine.error}
 totalPages={engine.totalPages}
 currentPage={engine.currentPage}
 onPageChange={engine.handlePageChange}
 totalElements={engine.totalElements}
 filters={engine.filters}
 getListingTypeLabel={getListingTypeLabel}
 onResetFilters={engine.resetFilters}
 updateFilters={engine.updateFilters}
 hasActiveFilters={engine.hasActiveFilters}
 searchTerm={searchTerm}
 searchMode={searchMode}
 onListingChanged={handleListingChanged}
 isSelectable={isSelectable}
 selectedIds={selectedIds}
 onToggleSelect={onToggleSelect}
 sortable={mode !== 'mine'}
 />
 )}
 </ListingsNavigation>
 </div>
 </div>
 );
};

export default ListingsModuleLayout;

