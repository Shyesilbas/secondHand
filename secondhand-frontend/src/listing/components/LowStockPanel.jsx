import { useCallback, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronDown } from 'lucide-react';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import { Button, Card } from '../../common/components/ui/index.js';
import { PriceInput } from '../../common/components/ui/PriceInput.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import { formatCurrency, parsePrice } from '../../common/formatters.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { listingService } from '../services/listingService.js';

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
          className="block truncate rounded text-base font-semibold text-text-primary hover:underline focus-ring"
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

/** Listings running out of stock, with one price or quantity for several of them at once. */
const LowStockPanel = ({ lowStock, onEdit, onUpdated }) => {
  const { t } = useTranslation();
  const { showSuccess, showError } = useNotification();
  const [bulkMode, setBulkMode] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkValue, setBulkValue] = useState('');
  const listings = lowStock.listings ?? [];
  const isQuantity = bulkMode === 'quantity';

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
  const { mutate: updateBatch, isPending: isSaving } = useMutation({
    mutationFn: ({ mode, ids, value }) =>
      mode === 'quantity'
        ? listingService.updateBatchQuantity(ids, value)
        : listingService.updateBatchPrice(ids, value),
    onSuccess: (_data, { ids }) => {
      showSuccess(
        t('updated_title', 'Güncellendi'),
        t('bulk_listings_updated', { defaultValue: '{{total}} ilan güncellendi.', total: ids.length }),
      );
      clearBulk();
      onUpdated();
    },
    onError: (e) =>
      showError(
        t('update_failed_title', 'Güncellenemedi'),
        getErrorMessage(e, t('bulk_update_failed', 'İlanlar güncellenemedi.')),
      ),
  });
  const applyBulk = () => {
    const ids = Array.from(selectedIds);
    if (!ids.length) {
      showError(t('bulk_no_selection_title', 'Seçim yapılmadı'), t('bulk_no_selection_body', 'En az bir ilan seç.'));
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
    updateBatch({ mode: bulkMode, ids, value: num });
  };
  return (
    <Card as="section" padding="none">
      <button
        type="button"
        onClick={lowStock.toggle}
        aria-expanded={lowStock.isOpen}
        className="flex w-full items-center gap-3 rounded-md px-5 py-4 text-left focus-ring"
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
                  <LowStockRow key={listing.id} listing={listing} onEdit={onEdit} />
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
                <Button size="sm" onClick={applyBulk} disabled={isSaving}>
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
};

export default LowStockPanel;
