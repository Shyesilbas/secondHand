import { useTranslation } from "react-i18next";
import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ROUTES } from '../../common/constants/routes.js';
import { useEnums } from '../../common/hooks/useEnums.js';
import { useListingEngine } from '../hooks/useListingEngine.js';
import ListingsModuleLayout from '../components/ListingsModuleLayout.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { listingService } from '../services/listingService.js';
import { parseError } from '../../common/errorHandler.js';
import { ListingQuickEdit } from '../components/ListingQuickEdit.jsx';
import { PriceInput } from '../../common/components/ui/PriceInput.jsx';
import { formatCurrency, parsePrice } from '../../common/formatters.js';
import { AlertTriangle, ChevronDown, ListChecks, Pencil, Plus, RefreshCcw, X } from 'lucide-react';
import Button, { buttonClasses } from '../../common/components/ui/Button.jsx';
import MyListingsBulkBar from '../components/MyListingsBulkBar.jsx';
import MyListingsStatusModal from '../components/MyListingsStatusModal.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
const LowStockCard = ({
  listing,
  onRefresh,
  showSuccess,
  showError
}) => {
  const { t } = useTranslation();
  return (
    <div
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded p-3 bg-background-primary border border-border-light hover:border-border transition-colors"
      onClick={e => e.stopPropagation()}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {listing.imageUrl ? (
          <img
            src={listing.imageUrl}
            alt={listing.title || ''}
            className="w-9 h-9 rounded object-cover border border-border-light shrink-0"
          />
        ) : (
          <div className="shrink-0 w-9 h-9 bg-background-secondary text-text-secondary border border-border-light rounded flex items-center justify-center font-semibold text-xs">
            {listing.title?.charAt(0)?.toUpperCase() || 'L'}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <h4 className="text-sm font-medium text-text-primary truncate">{listing.title}</h4>
          </div>
          <p className="text-xs text-text-tertiary tabular-nums truncate">{listing.listingNo}</p>
        </div>
      </div>

      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-2 shrink-0">
        <ListingQuickEdit
          listing={listing}
          onChanged={onRefresh}
          showSuccess={showSuccess}
          showError={showError}
        />
        <Link
          to={ROUTES.EDIT_LISTING(listing.id)}
          className="shrink-0 inline-flex items-center justify-center gap-1.5 h-9 px-3 text-sm font-medium text-text-secondary bg-background-secondary hover:bg-secondary-200 hover:text-text-primary border border-border-light rounded transition-colors"
        >
          <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>{t("edit")}</span>
        </Link>
      </div>
    </div>
  );
};
const MyListingsPage = () => {
  const {
    t
  } = useTranslation();
  const {
    getListingTypeLabel
  } = useEnums();
  const {
    showSuccess,
    showError
  } = useNotification();
  const queryClient = useQueryClient();
  const engine = useListingEngine({
    initialListingType: null,
    mode: 'mine'
  });
  const lowStock = engine.alerts?.lowStock;
  const [bulkMode, setBulkMode] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkValue, setBulkValue] = useState('');
  const [saving, setSaving] = useState(false);
  const listings = useMemo(() => lowStock?.listings ?? [], [lowStock]);

  // Select mode for batch status changes. The selection maps id -> status, so it survives page changes and
  // "select all" can hold listings that are not on screen. It belongs to the filter it was made under
  // (status, category, title): once the filter changes it reads as empty, so an action never reaches
  // listings selected under a filter the seller has left.
  const [selectMode, setSelectMode] = useState(false);
  const [selection, setSelection] = useState(() => ({ scope: '', items: new Map() }));
  const [selectingAll, setSelectingAll] = useState(false);
  const selectionFilter = useMemo(() => ({
    status: engine.mine?.status || null,
    listingType: engine.filters?.listingType || null,
    title: engine.filters?.title || null
  }), [engine.mine?.status, engine.filters?.listingType, engine.filters?.title]);
  const selectionScope = `${selectionFilter.status}|${selectionFilter.listingType}|${selectionFilter.title}`;
  const selectedItems = useMemo(
    () => (selection.scope === selectionScope ? selection.items : new Map()),
    [selection, selectionScope]
  );
  const selectedIdSet = useMemo(() => new Set(selectedItems.keys()), [selectedItems]);
  const visibleListings = useMemo(() => engine.filteredListings ?? [], [engine.filteredListings]);
  const updateSelection = useCallback(change => setSelection(prev => {
    const items = new Map(prev.scope === selectionScope ? prev.items : []);
    change(items);
    return { scope: selectionScope, items };
  }), [selectionScope]);
  const toggleStatusSelect = useCallback(id => {
    const listing = visibleListings.find(item => item.id === id);
    if (!listing) return;
    updateSelection(items => (items.has(id) ? items.delete(id) : items.set(id, listing.status)));
  }, [visibleListings, updateSelection]);
  const selectPage = useCallback(() => updateSelection(items => {
    visibleListings.forEach(listing => items.set(listing.id, listing.status));
  }), [visibleListings, updateSelection]);
  const selectAllListings = useCallback(async () => {
    setSelectingAll(true);
    try {
      const all = await listingService.getMyListingSelection(selectionFilter);
      setSelection({ scope: selectionScope, items: new Map(all.map(item => [item.id, item.status])) });
    } catch (err) {
      const parsed = parseError(err);
      showError(t('bulk_select_all_failed'), parsed.message, { errorCode: parsed.errorCode });
    } finally {
      setSelectingAll(false);
    }
  }, [selectionFilter, selectionScope, showError, t]);
  const clearStatusSelection = useCallback(() => setSelection({ scope: selectionScope, items: new Map() }), [selectionScope]);
  const exitSelectMode = useCallback(() => {
    setSelectMode(false);
    setSelection({ scope: '', items: new Map() });
  }, []);
  // A batch change can touch listings on every page, so all cached My Listings pages are refetched.
  const handleBulkDone = useCallback(() => {
    setSelection({ scope: '', items: new Map() });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.listings.mineAll });
  }, [queryClient]);
  // Low-stock batch quantity/price picker (separate from the status select mode above).
  const toggleSelect = useCallback(id => setSelectedIds(prev => {
    const s = new Set(prev);
    s.has(id) ? s.delete(id) : s.add(id);
    return s;
  }), []);
  const clearBulk = useCallback(() => {
    setBulkMode(null);
    setSelectedIds(new Set());
    setBulkValue('');
  }, []);
  const applyBulk = useCallback(async () => {
    const ids = Array.from(selectedIds);
    if (!ids.length) {
      showError(t('bulk_no_selection_title', 'Seçim yapılmadı'), t('bulk_no_selection_body', 'En az bir ilan seçin.'));
      return;
    }
    const num = bulkMode === 'quantity' ? parseInt(bulkValue, 10) : parsePrice(bulkValue);
    if (!Number.isFinite(num) || bulkMode === 'quantity' && num < 1 || bulkMode === 'price' && num < 0) {
      showError(t('bulk_invalid_value', 'Geçersiz değer'), bulkMode === 'quantity' ? t('bulk_invalid_quantity', 'Adet en az 1 olmalıdır.') : t('bulk_invalid_price', 'Fiyat 0 veya daha büyük olmalıdır.'));
      return;
    }
    setSaving(true);
    try {
      bulkMode === 'quantity' ? await listingService.updateBatchQuantity(ids, num) : await listingService.updateBatchPrice(ids, num);
      showSuccess(t('updated_title', 'Güncellendi'), t('bulk_listings_updated', { defaultValue: '{{total}} ilan güncellendi.', total: ids.length }));
      clearBulk();
      engine.refresh();
    } catch (e) {
      showError(t('update_failed_title', 'Güncellenemedi'), getErrorMessage(e, t('bulk_update_failed', 'İlanlar güncellenemedi.')));
    } finally {
      setSaving(false);
    }
  }, [bulkMode, bulkValue, selectedIds, showSuccess, showError, clearBulk, engine, t]);
  // Seller-wide status changes (all inactive -> active, all active -> inactive), independent of select mode.
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const handleStatusUpdated = useCallback(() => {
    setSelection({ scope: '', items: new Map() });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.listings.mineAll });
  }, [queryClient]);

  const extraActions = (
    <>
      <Button
        variant="secondary"
        onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
        aria-pressed={selectMode}
        className="shrink-0"
      >
        <ListChecks className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        {selectMode ? t("bulk_done") : t("bulk_select")}
      </Button>
      <Button variant="secondary" onClick={() => setStatusModalOpen(true)} className="shrink-0">
        <RefreshCcw className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        {t("status_update")}
      </Button>
      <Link to={ROUTES.CREATE_LISTING} className={`${buttonClasses('primary', 'md')} shrink-0`}>
        <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        {t("new_listing")}
      </Link>
    </>
  );

  const topSlot = useMemo(() => {
    const hasLowStock = lowStock && lowStock.count > 0;
    if (!hasLowStock) return null;
    const stockText = `${lowStock.count} listing${lowStock.count === 1 ? '' : 's'}`;
    return (
      <div className="space-y-3">
        <div className="bg-background-primary rounded border border-border-light overflow-hidden">
          <div
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 cursor-pointer hover:bg-background-secondary transition-colors"
            onClick={lowStock.toggle}
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-status-warning" strokeWidth={1.5} aria-hidden />
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h3 className="text-sm font-semibold text-text-primary">{t("inventory_alert")}</h3>
                <span className="text-sm text-text-secondary font-medium tabular-nums">
                  {stockText} {t("needs_attention")}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              {lowStock.isOpen && !bulkMode && (
                <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => setBulkMode('quantity')}
                    className="inline-flex items-center justify-center rounded text-sm font-medium transition-colors bg-background-secondary text-text-primary hover:bg-secondary-200 border border-border-light h-8 px-3"
                  >
                    {t("batch_stock")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkMode('price')}
                    className="inline-flex items-center justify-center rounded text-sm font-medium transition-colors bg-background-secondary text-text-primary hover:bg-secondary-200 border border-border-light h-8 px-3"
                  >
                    {t("batch_prices")}
                  </button>
                </div>
              )}
              <ChevronDown className={`w-4 h-4 text-text-muted transition-transform ${lowStock.isOpen ? 'rotate-180' : ''}`} strokeWidth={1.5} />
            </div>
          </div>

          {lowStock.isOpen && (
            <div className="p-3.5 bg-background-secondary border-t border-border-light">
              {!bulkMode ? (
                <div className={`grid grid-cols-1 ${lowStock.listings.length > 1 ? 'xl:grid-cols-2' : ''} gap-2.5`}>
                  {lowStock.listings.slice(0, 4).map(listing => (
                    <LowStockCard
                      key={listing.id}
                      listing={listing}
                      onRefresh={engine.refresh}
                      showSuccess={showSuccess}
                      showError={showError}
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 p-2.5 bg-background-primary rounded border border-border-light">
                    <div className="flex items-center gap-2">
                      {bulkMode === 'quantity' ? (
                        <input
                          type="number"
                          min={1}
                          value={bulkValue}
                          onChange={e => setBulkValue(e.target.value)}
                          placeholder={t("qty")}
                          className="w-24 h-8 px-2.5 text-sm tabular-nums bg-background-secondary border border-border-light rounded outline-none focus:border-primary"
                        />
                      ) : (
                        <PriceInput
                          value={parsePrice(bulkValue)}
                          onChange={n => setBulkValue(n != null ? String(n) : '')}
                          placeholder={t("price")}
                          compact
                          className="w-32 h-8 bg-background-secondary text-sm tabular-nums"
                        />
                      )}
                      <button
                        type="button"
                        onClick={applyBulk}
                        disabled={saving}
                        className="inline-flex items-center justify-center gap-1.5 rounded text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 bg-primary text-text-inverse hover:bg-primary-hover h-8 px-3"
                      >
                        {t("apply")}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={clearBulk}
                      className="p-1.5 rounded text-text-secondary hover:text-text-primary hover:bg-background-secondary transition-colors"
                    >
                      <X className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto">
                    {listings.map(listing => (
                      <label
                        key={listing.id}
                        className={`flex items-center gap-2.5 p-2.5 rounded border transition-colors cursor-pointer ${selectedIds.has(listing.id) ? 'bg-background-tertiary border-primary' : 'bg-background-primary border-border-light hover:border-border'}`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedIds.has(listing.id)}
                          onChange={() => toggleSelect(listing.id)}
                          className="w-4 h-4 rounded-sm border-border-light text-primary shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-text-primary truncate">{listing.title}</p>
                          <p className="text-xs text-text-secondary tabular-nums">
                            {t("current")} {bulkMode === 'quantity' ? `${listing.quantity} pcs` : formatCurrency(listing.price, listing.currency)}
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }, [lowStock, bulkMode, bulkValue, selectedIds, saving, applyBulk, clearBulk, listings, toggleSelect, engine.refresh, showSuccess, showError, t]);
  return <div className={`min-h-screen bg-background-page ${selectMode ? 'pb-32' : ''}`}>
    <ListingsModuleLayout mode="mine" title={t("my_listings")} getListingTypeLabel={getListingTypeLabel} engine={engine} extraActions={extraActions} topSlot={topSlot} isSelectable={selectMode} selectedIds={selectedIdSet} onToggleSelect={toggleStatusSelect} />
    <MyListingsStatusModal isOpen={statusModalOpen} onClose={() => setStatusModalOpen(false)} onDone={handleStatusUpdated} />
    {selectMode ? (
      <MyListingsBulkBar
        selectedItems={selectedItems}
        visibleListings={visibleListings}
        totalCount={engine.totalElements || 0}
        isFiltered={Boolean(selectionFilter.status || selectionFilter.listingType || selectionFilter.title)}
        selectingAll={selectingAll}
        onSelectPage={selectPage}
        onSelectAll={selectAllListings}
        onClear={clearStatusSelection}
        onClose={exitSelectMode}
        onDone={handleBulkDone}
      />
    ) : null}
  </div>;
};
export default MyListingsPage;