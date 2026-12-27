import { formatDateTime, formatLongDate, resolveEnumLabel } from '../../common/formatters.js';
import { ORDER_ACTIONS, ORDER_STATUSES as S } from '../constants/orderUiConstants.js';
import { hasOrderAction } from '../orderConstants.js';

const buyerTitles = (t) => ({
  [S.PENDING]: t('order_head_buyer_pending', 'Siparişin onay bekliyor'),
  [S.CONFIRMED]: t('order_head_buyer_preparing', 'Satıcı siparişini hazırlıyor'),
  [S.PROCESSING]: t('order_head_buyer_preparing', 'Satıcı siparişini hazırlıyor'),
  [S.SHIPPED]: t('order_head_buyer_shipped', 'Siparişin yolda'),
  [S.DELIVERED]: t('orders_band_complete_title', 'Siparişin eline ulaştı mı?'),
  [S.MEETUP_PENDING]: t('order_head_buyer_meetup', 'Satıcıyla buluşmaya hazırsın'),
  [S.HANDOVER_CONFIRMED]: t('orders_band_handover_title', 'Buluşma tamam, son onay kaldı'),
  [S.COMPLETED]: t('order_head_buyer_completed', 'Sipariş tamamlandı'),
});

const sellerTitles = (t) => ({
  [S.PENDING]: t('order_head_seller_pending', 'Sipariş onay bekliyor'),
  [S.CONFIRMED]: t('order_head_seller_ship', 'Siparişi kargoya ver'),
  [S.PROCESSING]: t('order_head_seller_ship', 'Siparişi kargoya ver'),
  [S.SHIPPED]: t('order_head_seller_shipped', 'Sipariş alıcıya gidiyor'),
  [S.DELIVERED]: t('order_head_seller_delivered', 'Teslim edildi, alıcının onayı bekleniyor'),
  [S.MEETUP_PENDING]: t('orders_band_verify_title', 'Alıcıyla buluşma bekliyor'),
  [S.HANDOVER_CONFIRMED]: t('orders_band_handover_title', 'Buluşma tamam, son onay kaldı'),
  [S.COMPLETED]: t('order_head_seller_completed', 'Satış tamamlandı'),
});

const sharedTitles = (t) => ({
  [S.CANCELLED]: t('order_head_cancelled', 'Sipariş iptal edildi'),
  [S.REFUNDED]: t('order_head_refunded', 'Sipariş iade edildi'),
  [S.VERIFICATION_LOCKED]: t('order_head_locked', 'Kod doğrulama geçici olarak kilitlendi'),
});

/** The one sentence that says where the order stands, in the viewer's words. */
export const getOrderHeadline = (order, isSeller, t) =>
  ({ ...sharedTitles(t), ...(isSeller ? sellerTitles(t) : buyerTitles(t)) })[order.status];

/** Until when the buyer can ask for a refund; null when the backend does not allow one. */
export const getRefundNote = (order, t) =>
  hasOrderAction(order, ORDER_ACTIONS.REFUND) && order.refundDeadline
    ? t('order_note_refund', {
        defaultValue: 'İade talebini {{date}} tarihine kadar, siparişi onaylamadan önce oluşturabilirsin.',
        date: formatDateTime(order.refundDeadline),
      })
    : null;

/** Short facts under the headline; every date comes from the backend. */
export const getOrderHeadlineNotes = (order, isSeller, enums, t) => {
  const { shipping, status } = order;
  const notes = [];
  if (status === S.SHIPPED && shipping?.estimatedDeliveryDate) {
    notes.push(
      t('order_note_estimated', {
        defaultValue: 'Tahmini teslimat {{date}}',
        date: formatLongDate(shipping.estimatedDeliveryDate),
      }),
    );
  }
  if (!isSeller && order.shipDeadline) {
    notes.push(
      t('order_note_ship_by', {
        defaultValue: 'En geç {{date}} tarihine kadar kargoya verilir, verilmezse paran iade edilir.',
        date: formatDateTime(order.shipDeadline),
      }),
    );
  }
  const refundNote = isSeller ? null : getRefundNote(order, t);
  if (refundNote) notes.push(refundNote);
  if (order.autoCompleteAt) {
    notes.push(
      isSeller
        ? t('order_note_auto_seller', {
            defaultValue: 'Alıcı onaylamazsa sipariş {{date}} sonrasında kendiliğinden tamamlanır.',
            date: formatDateTime(order.autoCompleteAt),
          })
        : t('order_auto_complete_note', {
            defaultValue: 'Onaylamazsan sipariş {{date}} sonrasında kendiliğinden tamamlanır.',
            date: formatDateTime(order.autoCompleteAt),
          }),
    );
  }
  if (shipping?.trackingNumber) {
    const carrier = resolveEnumLabel(enums, 'carriers', shipping.providerName);
    notes.push(
      [
        carrier,
        t('order_note_tracking', { defaultValue: 'Takip numarası {{number}}', number: shipping.trackingNumber }),
      ]
        .filter(Boolean)
        .join(' · '),
    );
  }
  return notes;
};
