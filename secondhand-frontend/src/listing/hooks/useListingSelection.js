import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { parseError } from '../../common/errorHandler.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { listingService } from '../services/listingService.js';

/** Select mode of My Listings; `engine` is the result of `useListingEngine({ mode: 'mine' })`. */
export const useListingSelection = (engine) => {
  const { t } = useTranslation();
  const { showError } = useNotification();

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
  return {
    selectMode,
    startSelectMode: () => setSelectMode(true),
    exitSelectMode,
    selectedItems,
    selectedIds: selectedIdSet,
    visibleListings,
    isFiltered: Boolean(selectionFilter.status || selectionFilter.listingType || selectionFilter.title),
    selectingAll,
    toggle: toggleStatusSelect,
    selectPage,
    selectAll: selectAllListings,
    clear: clearStatusSelection,
  };
};
