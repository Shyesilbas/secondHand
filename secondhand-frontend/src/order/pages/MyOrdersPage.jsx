import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useEnums } from '../../common/hooks/useEnums.js';
import { OrdersListLayout } from '../components/shared';
import { useOrderFlow } from '../hooks/useOrderFlow.js';
import { ROUTES } from '../../common/constants/routes.js';
import { ORDER_VIEW_MODES } from '../constants/orderUiConstants.js';

const MyOrders = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { enums } = useEnums();
  const flow = useOrderFlow({ viewMode: ORDER_VIEW_MODES.BUYER });

  return (
    <OrdersListLayout
      flow={flow}
      enums={enums}
      viewMode={ORDER_VIEW_MODES.BUYER}
      emptyText={t('orders_empty_title', 'Henüz siparişiniz bulunmuyor')}
      onStartShopping={() => navigate(ROUTES.LISTINGS)}
      analyticsPath={ROUTES.BUYER_DASHBOARD}
      analyticsLabel={t('orders_buyer_analytics', 'Alış analizi')}
    />
  );
};

// `?orderId=` is the older link to one order (stored notifications, mails); it opens the order's own page.
const MyOrdersPage = () => {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('orderId');
  if (orderId) return <Navigate to={ROUTES.MY_ORDER_DETAIL(encodeURIComponent(orderId))} replace />;
  return <MyOrders />;
};

export default MyOrdersPage;
