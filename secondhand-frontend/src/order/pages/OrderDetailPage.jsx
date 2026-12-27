import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import PageContainer from '../../common/components/layout/PageContainer.jsx';
import { Button, ErrorState } from '../../common/components/ui/index.js';
import PaymentReceiptModal from '../../common/components/modals/PaymentReceiptModal.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { ROUTES } from '../../common/constants/routes.js';
import { formatCurrency } from '../../common/formatters.js';
import { useEnums } from '../../common/hooks/useEnums.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import SupportRequestButton from '../../support/components/SupportRequestButton.jsx';
import useAddresses from '../../user/hooks/useAddresses.js';
import CancelRefundModal from '../components/CancelRefundModal.jsx';
import OrderCounterpart from '../components/orderDetails/OrderCounterpart.jsx';
import OrderDetailHeader from '../components/orderDetails/OrderDetailHeader.jsx';
import { OrderDetailsSkeleton } from '../components/orderDetails/OrderDetailsSkeleton.jsx';
import { AddressSection, NotesSection } from '../components/orderDetails/OrderEditableSections.jsx';
import { OrderItemsSection } from '../components/orderDetails/OrderItemsSection.jsx';
import { OrderPaymentSummary } from '../components/orderDetails/OrderPaymentSummary.jsx';
import OrderStatusPanel from '../components/orderDetails/OrderStatusPanel.jsx';
import { ORDER_ACTIONS } from '../constants/orderUiConstants.js';
import { useCompleteOrder } from '../hooks/useCompleteOrder.js';
import { useOrderDetailActions } from '../hooks/useOrderDetailActions.js';
import { useOrderDetails } from '../hooks/useOrderDetails.js';
import { orderItemIds, useOrderItemReviews } from '../hooks/useOrderItemReviews.js';
import { useOrderReceipt } from '../hooks/useOrderReceipt.js';
import { useOrderRefresh } from '../hooks/useOrderRefresh.js';
import { hasOrderAction } from '../orderConstants.js';
import { getBuyerName } from '../utils/orderDisplay.js';
import { getPaymentStatusIndicatorClass, getPaymentStatusTextClass } from '../utils/statusPresentation.js';

const Section = ({ children }) => <section>{children}</section>;
const SECTION_TITLE = 'mb-4 text-xl font-semibold tracking-tight text-text-primary';

/** One entry per seller in the order, in item order. */
const sellersOf = (items) => {
  const sellers = new Map();
  items.forEach((item) => {
    const name = [item.sellerName, item.sellerSurname].filter(Boolean).join(' ');
    const id = item.listing?.sellerId;
    if (name && !sellers.has(id ?? name)) sellers.set(id ?? name, { id, name, listing: item.listing });
  });
  return [...sellers.values()];
};

const OrderDetail = ({ orderId, isSeller }) => {
  const { t } = useTranslation();
  const { enums } = useEnums();
  const notification = useNotification();
  const queryClient = useQueryClient();
  const refresh = useOrderRefresh();
  const { order, isLoading, error, refetch } = useOrderDetails(orderId, isSeller);
  const { completeOrder, isCompleting } = useCompleteOrder();
  const { payment, openReceipt, closeReceipt } = useOrderReceipt();
  const location = useLocation();
  const navigate = useNavigate();
  // "Request a refund" in the orders list opens this page with the form.
  const [cancelRefundType, setCancelRefundType] = useState(location.state?.openRefund ? 'refund' : null);
  const closeRefund = () => {
    setCancelRefundType(null);
    // Otherwise a page reload would open the form again.
    if (location.state?.openRefund) navigate(location.pathname, { replace: true, state: null });
  };
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [shippingAddressId, setShippingAddressId] = useState(null);
  const [billingAddressId, setBillingAddressId] = useState(null);
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [orderNotes, setOrderNotes] = useState('');

  const { flags, actions } = useOrderDetailActions({
    isSellerView: isSeller,
    selectedOrder: order,
    orderNotes,
    selectedShippingAddressId: shippingAddressId,
    selectedBillingAddressId: billingAddressId,
    onChanged: refresh,
    notification,
    setIsEditingAddress,
    setIsEditingNotes,
  });
  const { addresses, loading: addressesLoading } = useAddresses({ enabled: isEditingAddress });

  const reviewIds = useMemo(() => (order ? orderItemIds([order]) : []), [order]);
  const { reviews, isLoading: reviewsLoading } = useOrderItemReviews(reviewIds, {
    enabled: !isSeller && hasOrderAction(order, ORDER_ACTIONS.REVIEW),
  });
  // `refresh` covers order data and item reviews; profile reviews and rating stats have their own key.
  const handleReviewed = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.reviews.all });
    refresh();
  }, [queryClient, refresh]);

  if (isLoading) return <OrderDetailsSkeleton />;
  if (error || !order) {
    return (
      <ErrorState title={t('od_load_failed', 'Sipariş detayları yüklenemedi')} description={error} onRetry={refetch} />
    );
  }

  const items = order.orderItems || [];
  const can = (action) => !isSeller && hasOrderAction(order, action);
  const isModifiable = can(ORDER_ACTIONS.EDIT);
  const sellers = isSeller ? [] : sellersOf(items);
  const buyerName =
    getBuyerName(order) || t('od_user_fallback', { defaultValue: 'Kullanıcı #{{id}}', id: order.userId });
  const supportSubject = {
    type: 'ORDER',
    orderId: order.id,
    label: order.orderNumber,
    currency: order.currency,
    items: items.map((item) => ({
      id: item.id,
      title: item.listing?.title || item.listing?.listingNo || item.listingTitle,
      quantity: item.quantity,
      totalPrice: item.totalPrice,
    })),
  };

  const startEditAddress = () => {
    setShippingAddressId(order.shippingAddress?.id || null);
    setBillingAddressId(order.billingAddress?.id || null);
    setIsEditingAddress(true);
  };
  const startEditNotes = () => {
    setOrderNotes(order.notes || '');
    setIsEditingNotes(true);
  };

  return (
    <>
      <OrderDetailHeader
        order={order}
        listPath={isSeller ? ROUTES.I_SOLD : ROUTES.MY_ORDERS}
        canRename={!isSeller}
        onRename={actions.handleSaveName}
        isSaving={flags.isSavingName}
      />

      <div className="mt-8">
        <OrderStatusPanel
          order={order}
          isSeller={isSeller}
          enums={enums}
          onComplete={completeOrder}
          isCompleting={isCompleting}
          onShip={actions.handleShipOrder}
          isProcessing={flags.isProcessing}
          onChanged={refresh}
        />
      </div>

      <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-16">
        <div className="min-w-0 space-y-12 lg:col-span-7">
          <OrderItemsSection
            CardComponent={Section}
            items={items}
            order={order}
            isSellerView={isSeller}
            showSellers={sellers.length > 1}
            orderReviews={reviews}
            reviewsLoading={reviewsLoading}
            onReviewSuccess={handleReviewed}
          />

          {isSeller ? (
            <section>
              <h2 className={SECTION_TITLE}>{t('buyer', 'Alıcı')}</h2>
              <OrderCounterpart
                userId={order.userId}
                name={buyerName}
                lines={[order.buyerEmail, order.buyerPhone]}
                chatTarget={order.userId ? { userId: order.userId } : null}
                isDirectChat
              />
            </section>
          ) : (
            sellers.length > 0 && (
              <section>
                <h2 className={SECTION_TITLE}>{t('seller', 'Satıcı')}</h2>
                <div className="space-y-5">
                  {sellers.map((seller) => (
                    <OrderCounterpart
                      key={seller.id ?? seller.name}
                      userId={seller.id}
                      name={seller.name}
                      chatTarget={seller.listing?.id ? seller.listing : null}
                    />
                  ))}
                </div>
              </section>
            )
          )}

          {(order.shippingAddress || isModifiable) && (
            <AddressSection
              CardComponent={Section}
              isEditingAddress={isEditingAddress}
              addressesLoading={addressesLoading}
              addresses={addresses}
              selectedShippingAddressId={shippingAddressId}
              selectedBillingAddressId={billingAddressId}
              setSelectedShippingAddressId={setShippingAddressId}
              setSelectedBillingAddressId={setBillingAddressId}
              handleSaveAddress={actions.handleSaveAddress}
              handleCancelEditAddress={() => setIsEditingAddress(false)}
              handleStartEditAddress={startEditAddress}
              isSavingAddress={flags.isSavingAddress}
              selectedOrder={order}
              isModifiable={isModifiable}
              showBilling={!isSeller}
            />
          )}

          {!isSeller && (
            <NotesSection
              CardComponent={Section}
              isEditingNotes={isEditingNotes}
              orderNotes={orderNotes}
              setOrderNotes={setOrderNotes}
              handleSaveNotes={actions.handleSaveNotes}
              handleCancelEditNotes={() => setIsEditingNotes(false)}
              handleStartEditNotes={startEditNotes}
              isSavingNotes={flags.isSavingNotes}
              selectedOrder={order}
              isModifiable={isModifiable}
            />
          )}
        </div>

        <div className="min-w-0 lg:col-span-5">
          <OrderPaymentSummary
            CardComponent={Section}
            isSellerView={isSeller}
            selectedOrder={order}
            enums={enums}
            formatCurrency={formatCurrency}
            getPaymentStatusIndicatorClass={getPaymentStatusIndicatorClass}
            getPaymentStatusTextClass={getPaymentStatusTextClass}
          />

          <div className="mt-6 flex flex-wrap gap-2 border-t border-border-light pt-6">
            {can(ORDER_ACTIONS.REFUND) && (
              <Button variant="soft" onClick={() => setCancelRefundType('refund')} disabled={flags.isProcessing}>
                {t('request_refund', 'İade Talep Et')}
              </Button>
            )}
            {order.paymentReference && (
              <Button variant="soft" onClick={() => openReceipt(order.paymentReference)}>
                <FileText className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                {t('view_invoice', 'Faturayı görüntüle')}
              </Button>
            )}
            <SupportRequestButton subject={supportSubject} variant="soft" size="md" />
            {can(ORDER_ACTIONS.CANCEL) && (
              <Button variant="danger" onClick={() => setCancelRefundType('cancel')} disabled={flags.isProcessing}>
                {t('cancel_order', 'Siparişi İptal Et')}
              </Button>
            )}
          </div>
        </div>
      </div>

      <PaymentReceiptModal isOpen={Boolean(payment)} onClose={closeReceipt} payment={payment} />
      {!isSeller && (
        <>
          <CancelRefundModal
            isOpen={cancelRefundType === 'cancel'}
            onClose={() => setCancelRefundType(null)}
            onSubmit={actions.handleCancelOrder}
            isSubmitting={flags.isProcessing}
            type="cancel"
            order={order}
          />
          <CancelRefundModal
            isOpen={cancelRefundType === 'refund' && can(ORDER_ACTIONS.REFUND)}
            onClose={closeRefund}
            onSubmit={actions.handleRefundOrder}
            isSubmitting={flags.isProcessing}
            type="refund"
            order={order}
          />
        </>
      )}
    </>
  );
};

/** One order as its own page: `/profile/orders/:orderId` for the buyer, `/profile/i-sold/:orderId` for the seller. */
const OrderDetailPage = () => {
  const { orderId } = useParams();
  const { pathname } = useLocation();
  const isSeller = pathname.startsWith(`${ROUTES.I_SOLD}/`);

  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer className="pb-16 pt-6">
        {/* The key drops open drafts when the page moves to another order. */}
        <OrderDetail key={`${isSeller}-${orderId}`} orderId={orderId} isSeller={isSeller} />
      </PageContainer>
    </div>
  );
};

export default OrderDetailPage;
