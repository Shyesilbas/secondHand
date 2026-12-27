import { useTranslation } from 'react-i18next';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, SlidersHorizontal } from 'lucide-react';
import PageContainer from '@/common/components/layout/PageContainer';
import PaymentReceiptModal from '../../common/components/modals/PaymentReceiptModal.jsx';
import PaymentHistory from '../components/PaymentHistory.jsx';
import PaymentFiltersModal from '../components/PaymentFiltersModal.jsx';
import PaymentSummaryPanel from '../components/PaymentSummaryPanel.jsx';
import { usePayments } from '../hooks/usePayments.js';
import { PAYMENT_DIRECTIONS, transactionTypeLabel } from '../paymentSchema.js';
import { useDebouncedValue } from '../../common/hooks/useDebouncedValue.js';
import PageHeader from '../../common/components/ui/PageHeader.jsx';
import Tabs from '../../common/components/ui/Tabs.jsx';
import DataPagination from '../../common/components/ui/DataPagination.jsx';
import { SearchPill } from '../../common/components/ui/PillControls.jsx';
import { buttonClasses } from '../../common/components/ui/buttonStyles.js';
import { PAGE_SIZE_OPTIONS_5_10_20_50 } from '../../common/constants/pagination.js';

const ALL_DIRECTIONS = 'ALL';
// Set in the filter dialog; the dot on its button counts only these, not the search or the direction.
const PANEL_FILTERS = ['transactionType', 'dateFrom', 'dateTo', 'amountMin', 'amountMax'];

const PaymentsPage = () => {
  const { t } = useTranslation();
  const {
    payments,
    isLoading,
    error,
    refetch,
    currentPage,
    pageSize,
    totalPages,
    totalElements,
    selectedPayment,
    isReceiptModalOpen,
    filters,
    showFilters,
    hasActiveFilters,
    shouldShowPagination,
    handleFilterChange,
    clearFilters,
    showReceipt,
    closeReceipt,
    handlePageChange,
    handlePageSizeChange,
    setShowFilters,
  } = usePayments();
  const [searchTerm, setSearchTerm] = useState('');
  // Search and direction run on the backend (`searchTerm`, `paymentDirection`) across every page.
  // Only a change in this box writes the filter, so the sidebar's seller input is not overwritten.
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const lastSentSearch = useRef(debouncedSearch);
  useEffect(() => {
    if (lastSentSearch.current === debouncedSearch) return;
    lastSentSearch.current = debouncedSearch;
    handleFilterChange('seller', debouncedSearch.trim());
  }, [debouncedSearch, handleFilterChange]);
  const directionFilter = filters.paymentDirection || '';
  const hasPanelFilters = PANEL_FILTERS.some((key) => Boolean(filters[key]));
  // Resetting also empties the search box, which writes the `seller` filter.
  const resetAll = useCallback(() => {
    lastSentSearch.current = '';
    setSearchTerm('');
    clearFilters();
  }, [clearFilters]);
  // Quotes every cell, so titles with commas, quotes or line breaks stay in their column.
  const exportCsv = useCallback(() => {
    const cell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const headers = ['Date', 'Type', 'Direction', 'Amount', 'Currency', 'Status', 'Listing'];
    const rows = payments.map((p) => [
      p.processedAt || '',
      transactionTypeLabel(t, p.transactionType),
      p.paymentDirection,
      p.amount,
      p.currency || '',
      p.status,
      p.listingTitle || '',
    ]);
    const csv = [headers, ...rows].map((r) => r.map(cell).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `transactions-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [payments, t]);
  const startItem = totalElements === 0 ? 0 : currentPage * pageSize + 1;
  const endItem = Math.min((currentPage + 1) * pageSize, totalElements);

  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer className="pb-16 pt-8">
        <PageHeader
          title={t('payment_history')}
          subtitle={t('payments_page_subtitle')}
          actions={
            <button type="button" onClick={exportCsv} disabled={!payments.length} className={buttonClasses('soft')}>
              <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              {t('export')}
            </button>
          }
        />

        {/* The summary is first in the source, so phones show it above the list; from lg it sits on the right. */}
        <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-3 lg:gap-12">
          <div className="lg:order-2">
            <PaymentSummaryPanel />
          </div>

          <div className="min-w-0 lg:order-1 lg:col-span-2">
            <div className="flex flex-wrap items-center gap-3">
              <Tabs
                variant="segmented"
                ariaLabel={t('payment_direction')}
                activeKey={directionFilter || ALL_DIRECTIONS}
                onChange={(key) => handleFilterChange('paymentDirection', key === ALL_DIRECTIONS ? '' : key)}
                items={[
                  { key: ALL_DIRECTIONS, label: t('all') },
                  { key: PAYMENT_DIRECTIONS.INCOMING, label: t('incoming') },
                  { key: PAYMENT_DIRECTIONS.OUTGOING, label: t('outgoing') },
                ]}
              />
              <SearchPill
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder={t('search_by_transaction_or_listing')}
                className="flex-1 basis-48"
              />
              <button
                type="button"
                onClick={() => setShowFilters(true)}
                aria-haspopup="dialog"
                className={`${buttonClasses('soft')} h-11`}
              >
                <SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                {t('filters')}
                {hasPanelFilters ? <span className="h-2 w-2 rounded-full bg-accent-teal" aria-hidden /> : null}
              </button>
            </div>

            <div className="mt-8">
              <PaymentHistory
                payments={payments}
                onShowReceipt={showReceipt}
                hasActiveFilters={hasActiveFilters}
                onClearFilters={resetAll}
                isLoading={isLoading}
                error={error}
                onRetry={refetch}
              />
            </div>

            {!isLoading && !error && (
              <DataPagination
                shouldShowPagination={shouldShowPagination}
                currentPage={currentPage}
                totalPages={totalPages}
                startItem={startItem}
                endItem={endItem}
                totalItems={totalElements}
                pageSize={pageSize}
                pageSizeOptions={PAGE_SIZE_OPTIONS_5_10_20_50}
                onPageChange={handlePageChange}
                onPageSizeChange={handlePageSizeChange}
              />
            )}
          </div>
        </div>
      </PageContainer>

      <PaymentFiltersModal
        isOpen={showFilters}
        onClose={() => setShowFilters(false)}
        filters={filters}
        onFilterChange={handleFilterChange}
        onReset={resetAll}
        hasActiveFilters={hasActiveFilters}
      />
      <PaymentReceiptModal isOpen={isReceiptModalOpen} onClose={closeReceipt} payment={selectedPayment} />
    </div>
  );
};
export default PaymentsPage;
