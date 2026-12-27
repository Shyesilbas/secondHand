import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import Button from '../../../common/components/ui/Button.jsx';
import { buttonClasses } from '../../../common/components/ui/buttonStyles.js';
import Skeleton from '../../../common/components/ui/Skeleton.jsx';
import { ROUTES } from '../../../common/constants/routes.js';
import { formatCurrency } from '../../../common/formatters.js';
import { OFFER_DEFAULTS, OFFER_TABS } from '../../../offer/offerConstants.js';
import { offerCounterpart } from '../../../offer/utils/offerPresentation.js';
import OrderPhoto from '../../../order/components/shared/OrderPhoto.jsx';
import ShipDeadline from '../../../order/components/shared/ShipDeadline.jsx';
import { ORDER_VIEW_MODES } from '../../../order/constants/orderUiConstants.js';
import { useCompleteOrder } from '../../../order/hooks/useCompleteOrder.js';
import { ORDER_NEXT_STEPS as STEP } from '../../../order/utils/nextStep.js';
import { getBuyerName, getOrderTitle, orderDetailPath } from '../../../order/utils/orderDisplay.js';
import { useAccountTasks } from '../../hooks/useAccountTasks.js';

const MAX_TASKS = 5;

const orderTask = ({ order, step, viewMode }, t, completeOrder) => {
  const person = viewMode === ORDER_VIEW_MODES.BUYER ? order.sellerFullName : getBuyerName(order);
  const to = orderDetailPath(order.id, viewMode);
  const base = { photo: order.orderItems?.[0]?.listing?.imageUrl, name: getOrderTitle(order, t), person, to };
  switch (step) {
    case STEP.COMPLETE:
      return {
        ...base,
        title: t('hub_task_complete', 'Teslim aldığını onayla'),
        action: t('orders_ui_confirm_receipt', 'Teslim aldım, onayla'),
        onClick: () => completeOrder(order.id),
      };
    case STEP.SHIP:
      return {
        ...base,
        title: t('hub_task_ship', 'Siparişi kargola'),
        action: t('orders_ui_ship_order', 'Kargoya ver'),
        deadline: order.shipDeadline,
      };
    case STEP.CONFIRM_HANDOVER:
      return {
        ...base,
        title: t('hub_task_handover', 'Buluşmadaki teslimatı onayla'),
        action: t('orders_ui_confirm_handover', 'Teslimatı onayla'),
      };
    case STEP.MEETUP_CODE:
      return {
        ...base,
        title: t('hub_task_code', 'Buluşmada kodunu göster'),
        action: t('orders_ui_meetup_code', 'Buluşma kodu'),
      };
    default:
      return {
        ...base,
        title: t('hub_task_verify', 'Buluşmada alıcının kodunu gir'),
        action: t('orders_ui_enter_meetup_code', 'Buluşma kodunu gir'),
      };
  }
};

const offerTask = ({ kind, offer }, t) => {
  const toAnswer = kind === 'offerToAnswer';
  return {
    photo: offer.listingImageUrl,
    name: offer.listingTitle || t('listing', 'İlan'),
    person: offerCounterpart(offer, toAnswer ? OFFER_TABS.RECEIVED : OFFER_TABS.MADE),
    amount: formatCurrency(offer.totalPrice, OFFER_DEFAULTS.FALLBACK_CURRENCY),
    title: toAnswer
      ? t('hub_task_offer', 'Teklifi yanıtla')
      : t('hub_task_offer_pay', 'Teklifin kabul edildi, ödemeye geç'),
    action: t('hub_task_offer_open', 'Teklife bak'),
    to: toAnswer ? `${ROUTES.OFFERS}?tab=${OFFER_TABS.RECEIVED}` : ROUTES.OFFERS,
  };
};

const TaskRow = ({ task, isFirst }) => {
  const variant = isFirst ? 'primary' : 'soft';
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 py-4">
      <OrderPhoto src={task.photo} size={200} className="h-20 w-20 rounded-lg" />
      <div className="min-w-0 flex-1 basis-52">
        <h3 className="text-base font-bold text-text-primary">{task.title}</h3>
        <p className="line-clamp-2 text-sm tabular-nums text-text-tertiary">
          {[task.name, task.amount, task.person].filter(Boolean).join(' · ')}
        </p>
        {task.deadline && <ShipDeadline deadline={task.deadline} className="mt-0.5 text-sm" />}
      </div>
      {task.onClick ? (
        <Button variant={variant} onClick={task.onClick}>
          {task.action}
        </Button>
      ) : (
        <Link to={task.to} className={buttonClasses(variant)}>
          {task.action}
        </Link>
      )}
    </li>
  );
};

/** "Waiting for you": the few things the user has to do, each with the button that does it. */
const AccountHubTasks = () => {
  const { t } = useTranslation();
  const { completeOrder } = useCompleteOrder();
  const { tasks, isLoading, isError, refetch } = useAccountTasks();
  const visible = tasks.slice(0, MAX_TASKS);
  const hiddenCount = tasks.length - visible.length;

  return (
    <section>
      <h2 className="text-xl font-semibold tracking-tight text-text-primary">
        {t('hub_tasks_title', 'Senden beklenenler')}
      </h2>

      {isLoading ? (
        <div className="divide-y divide-border-light" aria-busy="true">
          {['a', 'b'].map((k) => (
            <div key={k} className="flex items-center gap-5 py-4">
              <Skeleton className="h-20 w-20 shrink-0 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {visible.length > 0 && (
            <ul className="mt-2 divide-y divide-border-light">
              {visible.map((task, index) => (
                <TaskRow
                  key={task.key}
                  task={task.kind === 'order' ? orderTask(task, t, completeOrder) : offerTask(task, t)}
                  isFirst={index === 0}
                />
              ))}
            </ul>
          )}
          {isError ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <p className="text-sm text-status-error-text">{t('hub_tasks_failed', 'Bazı işler yüklenemedi.')}</p>
              <Button variant="soft" size="sm" onClick={refetch}>
                {t('try_again', 'Tekrar Dene')}
              </Button>
            </div>
          ) : (
            visible.length === 0 && (
              <p className="mt-3 max-w-prose text-base text-text-secondary">
                {t(
                  'hub_tasks_empty',
                  'Şu an bekleyen bir işin yok. Onaylayacağın teslimatlar, kargolayacağın siparişler ve gelen teklifler burada görünür.',
                )}
              </p>
            )
          )}
          <p className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            {hiddenCount > 0 && (
              <span className="text-text-tertiary">
                {t('hub_tasks_more', { defaultValue: '{{total}} iş daha var.', total: hiddenCount })}
              </span>
            )}
            <Link to={ROUTES.MY_ORDERS} className="font-semibold text-text-link hover:text-text-linkHover">
              {t('hub_all_orders', 'Tüm siparişler')}
            </Link>
            <Link to={ROUTES.I_SOLD} className="font-semibold text-text-link hover:text-text-linkHover">
              {t('hub_all_sales', 'Tüm satışlar')}
            </Link>
          </p>
        </>
      )}
    </section>
  );
};

export default AccountHubTasks;
