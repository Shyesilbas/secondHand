import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import Button from '../../../common/components/ui/Button.jsx';
import { buttonClasses } from '../../../common/components/ui/buttonStyles.js';
import { ROUTES } from '../../../common/constants/routes.js';
import { ORDER_STATUSES, ORDER_VIEW_MODES } from '../../constants/orderUiConstants.js';
import { ORDER_NEXT_STEPS as STEP, getOrderNextStep } from '../../utils/nextStep.js';
import { getOrderHeadline, getOrderHeadlineNotes } from '../../utils/orderHeadline.js';
import { getOrderStatusLabel } from '../../utils/statusPresentation.js';
import ShipDeadline from '../shared/ShipDeadline.jsx';
import MeetupHandoverSection from './MeetupHandoverSection.jsx';
import OrderStepper from './OrderStepper.jsx';
import { ShipOrderForm } from './ShipOrderForm.jsx';

const CLOSED_STATUSES = [ORDER_STATUSES.CANCELLED, ORDER_STATUSES.REFUNDED];

/** Where the order stands and the viewer's next step: the only panel and the only primary button of the page. */
const OrderStatusPanel = ({ order, isSeller, enums, onComplete, isCompleting, onShip, isProcessing, onChanged }) => {
  const { t } = useTranslation();
  const step = getOrderNextStep(order, isSeller ? ORDER_VIEW_MODES.SELLER : ORDER_VIEW_MODES.BUYER, {
    isReviewed: true,
  });
  const isMeetup = order.deliveryMethod === 'SAFE_MEETUP';
  const isClosed = CLOSED_STATUSES.includes(order.status);
  const headline = getOrderHeadline(order, isSeller, t) || getOrderStatusLabel(t, enums, order.status);
  const notes = getOrderHeadlineNotes(order, isSeller, enums, t);
  const shipmentPath = isSeller ? ROUTES.PROFILE_I_SOLD_SHIPMENT(order.id) : ROUTES.PROFILE_ORDER_SHIPMENT(order.id);
  const canTrack = !isMeetup && Boolean(order.shipping?.trackingNumber);

  return (
    <section
      className="space-y-8 rounded-lg border border-border-light bg-background-primary p-6 sm:p-10"
      aria-label={t('order_status', 'Sipariş durumu')}
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">{headline}</h2>
          {notes.map((note) => (
            <p key={note} className="mt-1.5 text-base tabular-nums text-text-secondary">
              {note}
            </p>
          ))}
          {isSeller && step === STEP.SHIP && order.shipDeadline && (
            <ShipDeadline deadline={order.shipDeadline} className="mt-1.5 text-base" />
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          {step === STEP.COMPLETE && (
            <Button size="xl" onClick={() => onComplete(order.id)} disabled={isCompleting}>
              {isCompleting ? t('completing', 'Tamamlanıyor…') : t('orders_ui_confirm_receipt', 'Teslim aldım, onayla')}
            </Button>
          )}
          {canTrack && (
            <Link
              to={shipmentPath}
              className={buttonClasses(order.status === ORDER_STATUSES.SHIPPED ? 'primary' : 'secondary', 'xl')}
            >
              {t('od_track_order', 'Kargoyu takip et')}
            </Link>
          )}
        </div>
      </div>

      {!isClosed && <OrderStepper order={order} />}
      {step === STEP.SHIP && (
        <ShipOrderForm carriers={enums.carriers || []} isProcessing={isProcessing} onShip={onShip} />
      )}
      {isMeetup && !isClosed && <MeetupHandoverSection order={order} isSeller={isSeller} onActionSuccess={onChanged} />}
    </section>
  );
};

export default OrderStatusPanel;
