import { useTranslation } from 'react-i18next';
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
import { AlertTriangle, ChevronDown, ListChecks, Plus, RefreshCcw } from 'lucide-react';
import Button, { buttonClasses } from '../../common/components/ui/Button.jsx';
import Card from '../../common/components/ui/Card.jsx';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import MyListingsBulkBar from '../components/MyListingsBulkBar.jsx';
import MyListingsStatusModal from '../components/MyListingsStatusModal.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
const LowStockRow = ({ listing, onEdit }) => {
  const { t } = useTranslation();
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md bg-background-tertiary">
        {listing.imageUrl && <img src={listing.imageUrl} alt="" className="h-full w-full object-contain" />}
      </div>
      <div className="min-w-0 flex-1">
        <Link
          to={ROUTES.EDIT_LISTING(listing.id)}
          title={t('edit')}
          className="block truncate rounded text-base font-semibold text-text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          {listing.title}
        </Link>
        <p className="text-sm tabular-nums text-text-tertiary">
          {formatCurrency(listing.price, listing.currency)} ·{' '}
          {t('stock_count', '{{count}} adet', { count: listing.quantity })}
        </p>
      </div>
      <Button variant="soft" onClick={() => onEdit(listing)} className="shrink-0">
        {t('price_and_stock', 'Fiyat ve stok')}
      </Button>
    </li>
  );
};
const MyListingsPage = () => {
  const { t } = useTranslation();
  const { getListingTypeLabel } = useEnums();
  const { showSuccess, showError } = useNotification();
  const queryClient = useQueryClient();
  const engine = useListingEngine({ mode: 'mine' });
  const lowStock = engine.alerts?.lowStock;
  const [bulkMode, setBulkMode] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkValue, setBulkValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [quickEditListing, setQuickEditListing] = useState(null);
  const listings = useMemo(() => lowStock?.listings ?? [], [lowStock]);

  // Select mode for batch status changes. The selection maps id -> status, so it survives page changes and
  // "select all" can hold listings that are not on screen. It belongs to the filter it was made under
  // (status, category, title): once the filter changes it reads as empty, so an action never reaches
  // listings selected under a filter the seller has left.
  const [selectMode, setSelectMode] = useState(false);
  const [selection, setSelection] = useState(() => ({ scope: '', items: new Map() }));
  const [selectingAll, setSelectingAll] = useState(false);
  const selectionFilter = useMemo(
    () => ({
      status: engine.mine?.status || null,
      listingType: engine.filters?.listingType || null,
      title: engine.filters?.title || null,
    }),
    [engine.mine?.status, engine.filters?.listingType, engine.filters?.title],
  );
  const selectionScope = `${selectionFilter.status}|${selectionFilter.listingType}|${selectionFilter.title}`;
  const selectedItems = useMemo(
    () => (selection.scope === selectionScope ? selection.items : new Map()),
    [selection, selectionScope],
  );
  const selectedIdSet = useMemo(() => new Set(selectedItems.keys()), [selectedItems]);
  const visibleListings = useMemo(() => engine.listings ?? [], [engine.listings]);
  const updateSelection = useCallback(
    (change) =>
      setSelection((prev) => {
        const items = new Map(prev.scope === selectionScope ? prev.items : []);
        change(items);
        return { scope: selectionScope, items };
      }),
    [selectionScope],
  );
  const toggleStatusSelect = useCallback(
    (id) => {
      const listing = visibleListings.find((item) => item.id === id);
      if (!listing) return;
      updateSelection((items) => (items.has(id) ? items.delete(id) : items.set(id, listing.status)));
    },
    [visibleListings, updateSelection],
  );
  const selectPage = useCallback(
    () =>
      updateSelection((items) => {
        visibleListings.forEach((listing) => items.set(listing.id, listing.status));
      }),
    [visibleListings, updateSelection],
  );
  const selectAllListings = useCallback(async () => {
    setSelectingAll(true);
    try {
      const all = await listingService.getMyListingSelection(selectionFilter);
      setSelection({ scope: selectionScope, items: new Map(all.map((item) => [item.id, item.status])) });
    } catch (err) {
      const parsed = parseError(err);
      showError(t('bulk_select_all_failed'), parsed.message, { errorCode: parsed.errorCode });
    } finally {
      setSelectingAll(false);
    }
  }, [selectionFilter, selectionScope, showError, t]);
  const clearStatusSelection = useCallback(
    () => setSelection({ scope: selectionScope, items: new Map() }),
    [selectionScope],
  );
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
  const toggleSelect = useCallback(
    (id) =>
      setSelectedIds((prev) => {
        const s = new Set(prev);
        s.has(id) ? s.delete(id) : s.add(id);
        return s;
      }),
    [],
  );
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
    if (!Number.isFinite(num) || (bulkMode === 'quantity' && num < 1) || (bulkMode === 'price' && num < 0)) {
      showError(
        t('bulk_invalid_value', 'Geçersiz değer'),
        bulkMode === 'quantity'
          ? t('bulk_invalid_quantity', 'Adet en az 1 olmalıdır.')
          : t('bulk_invalid_price', 'Fiyat 0 veya daha büyük olmalıdır.'),
      );
      return;
    }
    setSaving(true);
    try {
      bulkMode === 'quantity'
        ? await listingService.updateBatchQuantity(ids, num)
        : await listingService.updateBatchPrice(ids, num);
      showSuccess(
        t('updated_title', 'Güncellendi'),
        t('bulk_listings_updated', { defaultValue: '{{total}} ilan güncellendi.', total: ids.length }),
      );
      clearBulk();
      engine.refresh();
    } catch (e) {
      showError(
        t('update_failed_title', 'Güncellenemedi'),
        getErrorMessage(e, t('bulk_update_failed', 'İlanlar güncellenemedi.')),
      );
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

  const topSlot = useMemo(() => {
    const hasLowStock = lowStock && lowStock.count > 0;
    if (!hasLowStock) return null;
    const isQuantity = bulkMode === 'quantity';
    return (
      <Card as="section" padding="none">
        <button
          type="button"
          onClick={lowStock.toggle}
          aria-expanded={lowStock.isOpen}
          className="flex w-full items-center gap-3 rounded-md px-5 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 text-status-warning" strokeWidth={1.5} aria-hidden />
          <span className="flex-1 text-sm font-medium text-text-primary">
            {t('low_stock_summary', '{{count}} ilanın stoğu azalıyor', { count: lowStock.count })}
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-text-tertiary transition-transform duration-150 ${lowStock.isOpen ? 'rotate-180' : ''}`}
            strokeWidth={1.5}
            aria-hidden
          />
        </button>

        {lowStock.isOpen && (
          <div className="px-5 pb-4">
            {!bulkMode ? (
              <>
                <ul className="divide-y divide-border-light">
                  {lowStock.listings.slice(0, 4).map((listing) => (
                    <LowStockRow key={listing.id} listing={listing} onEdit={setQuickEditListing} />
                  ))}
                </ul>
                <div className="mt-2 flex flex-wrap gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setBulkMode('quantity')}>
                    {t('batch_stock')}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setBulkMode('price')}>
                    {t('batch_prices')}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <ul className="divide-y divide-border-light">
                  {listings.map((listing) => (
                    <li key={listing.id}>
                      <label className="flex cursor-pointer items-center gap-3 py-2.5 text-sm">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(listing.id)}
                          onChange={() => toggleSelect(listing.id)}
                          className="h-4 w-4 shrink-0 accent-accent-teal"
                        />
                        <span className="min-w-0 flex-1 truncate text-text-primary">{listing.title}</span>
                        <span className="shrink-0 tabular-nums text-text-tertiary">
                          {isQuantity
                            ? t('stock_count', '{{count}} adet', { count: listing.quantity })
                            : formatCurrency(listing.price, listing.currency)}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <div className="w-36">
                    {isQuantity ? (
                      <input
                        type="number"
                        min={1}
                        value={bulkValue}
                        onChange={(e) => setBulkValue(e.target.value)}
                        placeholder={t('qty')}
                        aria-label={t('qty')}
                        className={`${inputNormal} tabular-nums`}
                      />
                    ) : (
                      <PriceInput
                        value={parsePrice(bulkValue)}
                        onChange={(n) => setBulkValue(n != null ? String(n) : '')}
                        placeholder={t('price')}
                        aria-label={t('price')}
                        className="tabular-nums"
                      />
                    )}
                  </div>
                  <Button size="sm" onClick={applyBulk} disabled={saving}>
                    {t('apply')}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={clearBulk}>
                    {t('cancel')}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Card>
    );
  }, [lowStock, bulkMode, bulkValue, selectedIds, saving, applyBulk, clearBulk, listings, toggleSelect, t]);
  return (
    <div className={`min-h-screen bg-background-page ${selectMode ? 'pb-32' : ''}`}>
      <ListingsModuleLayout
        mode="mine"
        title={t('my_listings')}
        getListingTypeLabel={getListingTypeLabel}
        engine={engine}
        extraActions={extraActions}
        topSlot={topSlot}
        isSelectable={selectMode}
        selectedIds={selectedIdSet}
        onToggleSelect={toggleStatusSelect}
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
        onDone={handleStatusUpdated}
      />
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
    </div>
  );
};
export default MyListingsPage;
