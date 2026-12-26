import { useTranslation } from 'react-i18next';
import { useEnums } from '../../common/hooks/useEnums.js';
import { OrdersListLayout } from '../components/shared';
import { useOrderFlow } from '../hooks/useOrderFlow.js';
import { ROUTES } from '../../common/constants/routes.js';
import { ORDER_VIEW_MODES } from '../constants/orderUiConstants.js';

const ISoldPage = () => {
  const { t } = useTranslation();
  const { enums } = useEnums();
  const flow = useOrderFlow({ viewMode: ORDER_VIEW_MODES.SELLER });

  return (
    <OrdersListLayout
      flow={flow}
      enums={enums}
      viewMode={ORDER_VIEW_MODES.SELLER}
      emptyText={t('sold_empty_title', 'Henüz satışınız yok')}
      analyticsPath={ROUTES.SELLER_DASHBOARD}
      analyticsLabel={t('orders_seller_analytics', 'Satış analizi')}
    />
  );
};

export default ISoldPage;
