import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ListChecks, Plus, RefreshCcw } from 'lucide-react';
import { Button, buttonClasses } from '../../common/components/ui/index.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { ROUTES } from '../../common/constants/routes.js';
import { useEnums } from '../../common/hooks/useEnums.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { ListingQuickEdit } from '../components/ListingQuickEdit.jsx';
import ListingsModuleLayout from '../components/ListingsModuleLayout.jsx';
import LowStockPanel from '../components/LowStockPanel.jsx';
import MyListingsBulkBar from '../components/MyListingsBulkBar.jsx';
import MyListingsStatusModal from '../components/MyListingsStatusModal.jsx';
import { useListingEngine } from '../hooks/useListingEngine.js';
import { useListingSelection } from '../hooks/useListingSelection.js';

const MyListingsPage = () => {
  const { t } = useTranslation();
  const { getListingTypeLabel } = useEnums();
  const { showSuccess, showError } = useNotification();
  const queryClient = useQueryClient();
  const engine = useListingEngine({ mode: 'mine' });
  const lowStock = engine.alerts?.lowStock;
  const selection = useListingSelection(engine);
  const { selectMode, clear: clearSelection } = selection;
  const [quickEditListing, setQuickEditListing] = useState(null);
  const [statusModalOpen, setStatusModalOpen] = useState(false);

  // A batch or seller-wide status change can touch listings on every page, so all cached pages are refetched.
  const handleStatusesChanged = useCallback(() => {
    clearSelection();
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.listings.mineAll });
  }, [clearSelection, queryClient]);

  const extraActions = (
    <>
      <Button
        variant="secondary"
        onClick={() => (selectMode ? selection.exitSelectMode() : selection.startSelectMode())}
        aria-pressed={selectMode}
        className="shrink-0"
      >
        <ListChecks className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        {selectMode ? t('bulk_done') : t('bulk_select')}
      </Button>
      <Button variant="secondary" onClick={() => setStatusModalOpen(true)} className="shrink-0">
        <RefreshCcw className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        {t('status_update')}
      </Button>
      <Link to={ROUTES.CREATE_LISTING} className={`${buttonClasses('primary', 'md')} shrink-0`}>
        <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        {t('new_listing')}
      </Link>
    </>
  );

  return (
    <div className={`min-h-screen bg-background-page ${selectMode ? 'pb-32' : ''}`}>
      <ListingsModuleLayout
        mode="mine"
        title={t('my_listings')}
        getListingTypeLabel={getListingTypeLabel}
        engine={engine}
        extraActions={extraActions}
        topSlot={
          lowStock?.count > 0 ? (
            <LowStockPanel lowStock={lowStock} onEdit={setQuickEditListing} onUpdated={engine.refresh} />
          ) : null
        }
        isSelectable={selectMode}
        selectedIds={selection.selectedIds}
        onToggleSelect={selection.toggle}
      />
      {quickEditListing ? (
        <ListingQuickEdit
          listing={quickEditListing}
          onClose={() => setQuickEditListing(null)}
          onChanged={engine.refresh}
          showSuccess={showSuccess}
          showError={showError}
        />
      ) : null}
      <MyListingsStatusModal
        isOpen={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        onDone={handleStatusesChanged}
      />
      {selectMode ? (
        <MyListingsBulkBar
          selectedItems={selection.selectedItems}
          visibleListings={selection.visibleListings}
          totalCount={engine.totalElements || 0}
          isFiltered={selection.isFiltered}
          selectingAll={selection.selectingAll}
          onSelectPage={selection.selectPage}
          onSelectAll={selection.selectAll}
          onClear={selection.clear}
          onClose={selection.exitSelectMode}
          onDone={handleStatusesChanged}
        />
      ) : null}
    </div>
  );
};

export default MyListingsPage;
