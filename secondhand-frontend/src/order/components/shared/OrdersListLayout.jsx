import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Package, Search } from 'lucide-react';
import PageContainer from '../../../common/components/layout/PageContainer.jsx';
import { EmptyState, ErrorState, PageHeader } from '../../../common/components/ui/index.js';
import { FilterPills, LinkSwitch, SearchPill, SelectPill } from '../../../common/components/ui/PillControls.jsx';
import DataPagination from '../../../common/components/ui/DataPagination.jsx';
import ReviewModal from '../../../reviews/components/ReviewModal.jsx';
import { ROUTES } from '../../../common/constants/routes.js';
import { formatCurrency } from '../../../common/formatters.js';
import { ORDER_DEFAULTS, ORDER_LIST_TABS, ORDER_VIEW_MODES } from '../../constants/orderUiConstants.js';
import { usePendingOrders } from '../../hooks/usePendingOrders.js';
import OrderRow, { OrderRowSkeleton } from './OrderRow.jsx';
import PendingOrderBand from './PendingOrderBand.jsx';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus';

const ViewSwitch = () => {
  const { t } = useTranslation();
  return (
    <LinkSwitch
      label={t('orders_view_switch', 'Sipariş görünümü')}
      items={[
        { to: ROUTES.MY_ORDERS, label: t('orders_ui_bought', 'Aldıklarım') },
        { to: ROUTES.I_SOLD, label: t('orders_ui_sold', 'Sattıklarım') },
      ]}
    />
  );
};

const StatusTabs = ({ activeTab, onChange, getTabCount }) => {
  const { t } = useTranslation();
  const tabs = [
    { key: ORDER_LIST_TABS.ALL, label: t('orders_ui_tab_all', 'Tümü') },
    { key: ORDER_LIST_TABS.ACTION, label: t('orders_ui_tab_action', 'Senden beklenen') },
    { key: ORDER_LIST_TABS.PREPARING, label: t('orders_ui_tab_preparing', 'Hazırlanıyor') },
    { key: ORDER_LIST_TABS.IN_DELIVERY, label: t('orders_ui_tab_in_delivery', 'Teslimatta') },
    { key: ORDER_LIST_TABS.COMPLETED, label: t('orders_ui_tab_completed', 'Teslim edildi') },
    { key: ORDER_LIST_TABS.CLOSED, label: t('orders_ui_tab_closed', 'İptal ve iade') },
  ];
  return (
    <FilterPills
      label={t('order_status_filters', 'Sipariş durumu filtreleri')}
      items={tabs.map((tab) => ({ ...tab, count: getTabCount(tab.key) }))}
      activeKey={activeTab}
      onChange={onChange}
    />
  );
};

const SearchBox = ({ search }) => {
  const { t } = useTranslation();
  const { searchTerm, setSearchTerm, clearSearch, handleSearch } = search;
  return (
    <form
      onSubmit={handleSearch}
      className="min-w-0 flex-1 sm:w-72 sm:flex-none"
      role="search"
      aria-label={t('search_orders', 'Siparişlerde ara')}
    >
      <SearchPill
        value={searchTerm}
        onChange={setSearchTerm}
        onClear={clearSearch}
        placeholder={t('orders_ui_search_placeholder', 'Sipariş no, ürün veya kişi')}
      />
    </form>
  );
};

const DeliverySelect = ({ value, onChange }) => {
  const { t } = useTranslation();
  return (
    <SelectPill label={t('orders_ui_delivery_label', 'Teslimat yöntemi')} value={value} onChange={onChange}>
      <option value="ALL">{t('orders_ui_delivery_all', 'Tüm teslimatlar')}</option>
      <option value="CARGO">{t('orders_ui_delivery_cargo', 'Kargo')}</option>
      <option value="SAFE_MEETUP">{t('orders_ui_delivery_meetup', 'Güvenli buluşma')}</option>
    </SelectPill>
  );
};

/** Orders list for both sides: the pending order on top, status pills with counts, then boxless rows. */
const OrdersListLayout = ({ flow, enums, viewMode, emptyText, onStartShopping, analyticsPath, analyticsLabel }) => {
  const { t } = useTranslation();
  const isBuyer = viewMode === ORDER_VIEW_MODES.BUYER;
  const { orders, search, tabs, pagination, reviewQuick } = flow;
  const { pending } = usePendingOrders(viewMode);
  const hasActiveFilter = tabs.activeTab !== ORDER_LIST_TABS.ALL || flow.deliveryMethodFilter !== 'ALL';
  const top = !search.isSearchMode && !hasActiveFilter && pagination.number === 0 ? pending[0] : null;
  const heldAmount = !isBuyer ? Number(flow.escrow.pendingEscrowAmount) || 0 : 0;

  const changeTab = (tab) => {
    if (search.isSearchMode) search.clearSearch();
    tabs.setActiveTab(tab);
  };
  const clearFilters = () => {
    tabs.setActiveTab(ORDER_LIST_TABS.ALL);
    flow.setDeliveryMethodFilter('ALL');
  };

  let body;
  if (flow.loading) {
    body = (
      <div className="divide-y divide-border-light" aria-busy="true">
        {['a', 'b', 'c', 'd'].map((k) => (
          <OrderRowSkeleton key={k} />
        ))}
      </div>
    );
  } else if (flow.error) {
    body = (
      <ErrorState
        title={t('orders_load_failed', 'Siparişler yüklenemedi')}
        description={flow.error}
        onRetry={flow.refreshAll}
      />
    );
  } else if (!orders.length) {
    if (search.isSearchMode) {
      body = (
        <EmptyState
          icon={Search}
          title={t('orders_ui_search_empty_title', {
            defaultValue: '"{{q}}" ile eşleşen sipariş bulunamadı',
            q: search.orderNumber,
          })}
          description={t('orders_ui_search_empty_body', 'Sipariş numarasını kontrol edip tekrar deneyin.')}
          primaryAction={{ label: t('orders_ui_clear_search', 'Aramayı temizle'), onClick: search.clearSearch }}
        />
      );
    } else if (hasActiveFilter) {
      body = (
        <EmptyState
          icon={Package}
          title={t('orders_ui_filtered_empty_title', 'Bu filtreyle eşleşen sipariş yok')}
          description={t('orders_ui_filtered_empty_body', 'Başka bir durum ya da teslimat yöntemi deneyin.')}
          primaryAction={{ label: t('orders_ui_clear_filters', 'Filtreleri temizle'), onClick: clearFilters }}
        />
      );
    } else {
      body = (
        <EmptyState
          icon={Package}
          title={emptyText}
          description={
            isBuyer
              ? t(
                  'orders_ui_empty_buyer_body',
                  'Binlerce avantajlı ikinci el ilanı keşfedin ve ilk siparişinizi oluşturun.',
                )
              : t('orders_ui_empty_seller_body', 'Satışa çıkardığınız ürünler alıcı bulduğunda burada listelenecektir.')
          }
          primaryAction={
            onStartShopping
              ? { label: t('orders_ui_start_shopping', 'Alışverişe başla'), onClick: onStartShopping }
              : undefined
          }
        />
      );
    }
  } else {
    body = (
      <ul className="divide-y divide-border-light">
        {orders.map((order) => (
          <li key={order.id}>
            <OrderRow
              order={order}
              viewMode={viewMode}
              enums={enums}
              isReviewed={Boolean(flow.reviews.reviewedOrderSummaries[order.id])}
              onComplete={flow.actions.completeOrder}
              onReview={reviewQuick.openForOrder}
            />
          </li>
        ))}
      </ul>
    );
  }

  const { number, size, totalPages, totalElements } = pagination;

  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer className="pb-16 pt-8">
        <PageHeader
          title={t('orders', 'Siparişler')}
          subtitle={
            heldAmount > 0
              ? t('orders_sales_held', {
                  defaultValue: '{{amount}} satış geliri güvencede bekliyor',
                  amount: formatCurrency(heldAmount),
                })
              : null
          }
          actions={<ViewSwitch />}
        />

        {top && (
          <div className="mt-8">
            <PendingOrderBand
              order={top.order}
              step={top.step}
              viewMode={viewMode}
              onComplete={flow.actions.completeOrder}
            />
          </div>
        )}

        <div className="mb-3 mt-8 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <StatusTabs
            activeTab={search.isSearchMode ? null : tabs.activeTab}
            onChange={changeTab}
            getTabCount={tabs.getTabCount}
          />
          <div className="flex items-center gap-2">
            <SearchBox search={search} />
            <DeliverySelect value={flow.deliveryMethodFilter} onChange={flow.setDeliveryMethodFilter} />
          </div>
        </div>

        {body}

        {!flow.loading && totalPages > 0 && (
          <DataPagination
            shouldShowPagination
            currentPage={number}
            totalPages={totalPages}
            startItem={totalElements === 0 ? 0 : number * size + 1}
            endItem={Math.min((number + 1) * size, totalElements)}
            totalItems={totalElements}
            pageSize={size}
            pageSizeOptions={ORDER_DEFAULTS.PAGE_SIZE_OPTIONS}
            onPageChange={flow.loadPage}
            onPageSizeChange={(newSize) => flow.fetchOrders(0, newSize, flow.sortField, flow.sortDirection)}
          />
        )}

        <div className="mt-10 flex flex-col gap-3 border-t border-border-light pt-6 text-sm sm:flex-row sm:items-start sm:justify-between sm:gap-10">
          <p className="max-w-prose text-text-tertiary">
            {isBuyer
              ? t('orders_ui_buyer_note_body', 'Ürünü teslim aldığını onaylayana kadar ödemen satıcıya aktarılmaz.')
              : t(
                  'orders_ui_ship_deadline_note_body',
                  'Kargo siparişlerini 72 saat içinde kargolaman gerekir. Süre siparişin verildiği andan başlar; zamanında verilmeyen sipariş otomatik iptal edilir ve alıcıya ücret iadesi yapılır.',
                )}
          </p>
          <Link
            to={analyticsPath}
            className={`shrink-0 rounded-sm font-semibold text-text-link hover:text-text-linkHover ${FOCUS}`}
          >
            {analyticsLabel}
          </Link>
        </div>
      </PageContainer>

      <ReviewModal
        isOpen={Boolean(reviewQuick.isOpen && reviewQuick.target?.orderItem)}
        onClose={reviewQuick.close}
        orderItem={reviewQuick.target?.orderItem}
        fallbackOrderId={reviewQuick.target?.orderId}
        onReviewCreated={reviewQuick.onReviewCreated}
      />
    </div>
  );
};

export default OrdersListLayout;
