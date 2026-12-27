import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import ContactSellerButton from '../../../chat/components/ContactSellerButton.jsx';
import Button from '../../../common/components/ui/Button.jsx';
import { buttonClasses } from '../../../common/components/ui/buttonStyles.js';
import { formatDateTime } from '../../../common/formatters.js';
import { ORDER_VIEW_MODES } from '../../constants/orderUiConstants.js';
import { ORDER_NEXT_STEPS as STEP } from '../../utils/nextStep.js';
import { getRefundNote } from '../../utils/orderHeadline.js';
import { getBuyerName, getOrderTitle, orderDetailPath } from '../../utils/orderDisplay.js';
import OrderPhoto from './OrderPhoto.jsx';
import ShipDeadline from './ShipDeadline.jsx';

const copyFor = (step, order, t) => {
  const item = getOrderTitle(order, t);
  switch (step) {
    case STEP.COMPLETE:
      return {
        title: t('orders_band_complete_title', 'Siparişin eline ulaştı mı?'),
        body: t('orders_band_complete_body', {
          defaultValue:
            '{{item}} teslim edildi. Onayladığında ödemen satıcıya aktarılır. Sorun varsa onaylama, önce satıcıya yaz.',
          item,
        }),
        action: t('orders_ui_confirm_receipt', 'Teslim aldım, onayla'),
      };
    case STEP.CONFIRM_HANDOVER:
      return {
        title: t('orders_band_handover_title', 'Buluşma tamam, son onay kaldı'),
        body: t('orders_band_handover_body', {
          defaultValue: '{{item}} elden teslim edildi. Onayla ki ödeme satıcıya aktarılsın.',
          item,
        }),
        action: t('orders_ui_confirm_handover', 'Teslimatı onayla'),
      };
    case STEP.MEETUP_CODE:
      return {
        title: t('orders_band_code_title', 'Buluşma kodun hazır'),
        body: t('orders_band_code_body', {
          defaultValue: '{{item}} için satıcıyla buluştuğunda kodunu göster. Ürünü görmeden kodu verme.',
          item,
        }),
        action: t('orders_band_code_action', 'Kodu göster'),
      };
    case STEP.VERIFY_MEETUP:
      return {
        title: t('orders_band_verify_title', 'Alıcıyla buluşma bekliyor'),
        body: t('orders_band_verify_body', {
          defaultValue: '{{item}} teslim edilirken alıcının ekranındaki 6 haneli kodu gir.',
          item,
        }),
        action: t('orders_ui_enter_meetup_code', 'Buluşma kodunu gir'),
      };
    default:
      return {
        title: t('orders_band_ship_title', 'Kargoya vermen gereken bir sipariş var'),
        body: t('orders_band_ship_body', {
          defaultValue:
            '{{item}} alıcısını bekliyor. Süre dolarsa sipariş iptal edilir ve alıcıya para iadesi yapılır.',
          item,
        }),
        action: t('orders_ui_ship_order', 'Kargoya ver'),
      };
  }
};

/** The most urgent order that waits for the viewer, above the list: what it is, what happens next, one main button. */
const PendingOrderBand = ({ order, step, viewMode, onComplete }) => {
  const { t } = useTranslation();
  const isBuyer = viewMode === ORDER_VIEW_MODES.BUYER;
  const { title, body, action } = copyFor(step, order, t);
  const listing = order.orderItems?.[0]?.listing;
  const refundNote = step === STEP.COMPLETE ? getRefundNote(order, t) : null;

  return (
    <section className="flex flex-col overflow-hidden rounded-lg border border-border-light bg-background-primary md:flex-row md:items-stretch">
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 p-6 sm:p-10">
        <h2 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">{title}</h2>
        <p className="max-w-prose text-base text-text-secondary">{body}</p>
        {step === STEP.SHIP && order.shipDeadline && (
          <ShipDeadline deadline={order.shipDeadline} className="text-base" />
        )}
        {refundNote && <p className="text-sm tabular-nums text-text-secondary">{refundNote}</p>}
        {step === STEP.COMPLETE && order.autoCompleteAt && (
          <p className="text-sm tabular-nums text-text-secondary">
            {t('order_auto_complete_note', {
              defaultValue: 'Onaylamazsan sipariş {{date}} sonrasında kendiliğinden tamamlanır.',
              date: formatDateTime(order.autoCompleteAt),
            })}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-3">
          {step === STEP.COMPLETE ? (
            <Button size="xl" onClick={() => onComplete(order.id)}>
              {action}
            </Button>
          ) : (
            <Link to={orderDetailPath(order.id, viewMode)} className={buttonClasses('primary', 'xl')}>
              {action}
            </Link>
          )}
          {isBuyer && listing?.sellerId && (
            <ContactSellerButton
              listing={listing}
              variant="secondary"
              size="xl"
              label={t('orders_write_seller', 'Satıcıya yaz')}
            />
          )}
          {refundNote && (
            <Link
              to={orderDetailPath(order.id, viewMode)}
              state={{ openRefund: true }}
              className={buttonClasses('ghost', 'xl')}
            >
              {t('request_refund', 'İade Talep Et')}
            </Link>
          )}
          {!isBuyer && order.userId && (
            <ContactSellerButton
              listing={{ userId: order.userId }}
              isDirectChat
              variant="secondary"
              size="xl"
              label={t('orders_write_buyer', 'Alıcıya yaz')}
            />
          )}
        </div>
        {!isBuyer && getBuyerName(order) && (
          <p className="text-sm text-text-secondary">
            {t('orders_ui_buyer_prefix', 'Alıcı')}: {getBuyerName(order)}
          </p>
        )}
      </div>
      <Link
        to={orderDetailPath(order.id, viewMode)}
        tabIndex={-1}
        aria-hidden="true"
        className="block h-52 shrink-0 md:h-auto md:w-72 lg:w-80"
      >
        <OrderPhoto src={listing?.imageUrl} size={640} className="h-full max-h-80 w-full" />
      </Link>
    </section>
  );
};

export default PendingOrderBand;
