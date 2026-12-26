import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { ErrorState, PageHeader, Skeleton } from '../../common/components/ui/index.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { ROUTES } from '../../common/constants/routes.js';
import { useAdminOrderDetail } from '../hooks/useAdminQueries.js';
import { enumLabel } from '../constants/adminLabels.js';
import { fmtDateTime, fmtMoney } from '../utils/adminFormat.js';
import AdminSection, { AdminField, AdminFieldGrid } from '../components/AdminSection.jsx';
import AdminStatusDot from '../components/AdminStatusDot.jsx';
import AdminPaymentRow from '../components/AdminPaymentRow.jsx';
import { AdminListingLink, AdminSupportLink, AdminUserLink } from '../components/AdminEntityLink.jsx';

/** Read-only operator view of one order: lines with their escrow, payment records, shipping and help requests. */
const AdminOrderDetailPage = () => {
  const { orderNumber } = useParams();
  const { t } = useTranslation();
  const detail = useAdminOrderDetail(orderNumber);

  if (detail.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (detail.isError) {
    return (
      <ErrorState
        description={getErrorMessage(detail.error, t('admin_order_load_error', 'Sipariş yüklenemedi.'))}
        onRetry={() => detail.refetch()}
      />
    );
  }

  const d = detail.data;
  const o = d.order;
  const p = d.pricing;
  const escrowByItem = Object.fromEntries((d.escrows ?? []).map((e) => [e.orderItemId, e]));

  return (
    <div className="space-y-6">
      <PageHeader
        back={
          <Link
            to={ROUTES.ADMIN_ORDERS}
            className="inline-flex items-center gap-1 text-sm text-text-secondary hover:text-text-primary"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {t('admin_nav_orders', 'Siparişler')}
          </Link>
        }
        title={o.orderNumber}
        badge={
          <span className="flex flex-wrap items-center gap-3">
            <AdminStatusDot group="orderStatus" value={o.status} />
            <AdminStatusDot group="paymentStatus" value={o.paymentStatus} />
          </span>
        }
        subtitle={fmtDateTime(o.createdAt)}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <AdminSection title={t('admin_order_items', 'Kalemler ve güvence')} padding="none">
            <ul className="divide-y divide-border-light">
              {d.items.map((item) => {
                const escrow = escrowByItem[item.id];
                return (
                  <li key={item.id} className="px-5 py-3 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <AdminListingLink id={item.listingId} listingNo={item.listingNo} title={item.listingTitle} />
                        <p className="text-text-tertiary">
                          {item.listingNo} · {t('admin_seller', 'Satıcı')}:{' '}
                          <AdminUserLink id={item.sellerId} label={item.sellerEmail} />
                        </p>
                        {(item.campaignName || Number(item.couponDiscount) > 0) && (
                          <p className="text-text-tertiary">
                            {item.campaignName ? `${item.campaignName} -${fmtMoney(item.campaignDiscount)}` : ''}
                            {Number(item.couponDiscount) > 0
                              ? ` ${t('admin_coupon', 'Kupon')} -${fmtMoney(item.couponDiscount)}`
                              : ''}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="tabular-nums text-text-price">{fmtMoney(item.totalPrice, o.currency)}</p>
                        <p className="tabular-nums text-text-tertiary">
                          {item.quantity} x {fmtMoney(item.unitPrice, o.currency)}
                        </p>
                      </div>
                    </div>
                    {escrow && (
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-secondary">
                        <span>{t('admin_escrow', 'Güvence')}</span>
                        <AdminStatusDot group="paymentStatus" value={escrow.status} />
                        <span className="tabular-nums">{fmtMoney(escrow.amount, o.currency)}</span>
                        <span className="tabular-nums text-text-tertiary">
                          {t('admin_escrow_commission', 'Komisyon {{v}}', {
                            v: fmtMoney(escrow.commissionAmount, o.currency),
                          })}
                        </span>
                        {Number(escrow.shippingDeduction) > 0 && (
                          <span className="tabular-nums text-text-tertiary">
                            {t('admin_escrow_shipping', 'Kargo kesintisi {{v}}', {
                              v: fmtMoney(escrow.shippingDeduction, o.currency),
                            })}
                          </span>
                        )}
                        <span className="tabular-nums text-text-tertiary">
                          {fmtDateTime(escrow.releasedAt || escrow.refundedAt || escrow.blockedAt)}
                        </span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </AdminSection>

          <AdminSection title={t('admin_order_payments', 'Ödeme kayıtları')} padding="none">
            {d.payments?.length ? (
              <ul className="divide-y divide-border-light">
                {d.payments.map((pay) => (
                  <AdminPaymentRow key={pay.id} payment={pay} />
                ))}
              </ul>
            ) : (
              <p className="px-5 py-4 text-sm text-text-tertiary">
                {t('admin_order_no_payments', 'Bu siparişe bağlı ödeme kaydı yok.')}
              </p>
            )}
          </AdminSection>

          <AdminSection title={t('admin_order_support', 'Yardım talepleri')} padding="none">
            {d.supportRequests?.length ? (
              <ul className="divide-y divide-border-light">
                {d.supportRequests.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                    <div className="min-w-0">
                      <AdminSupportLink id={r.id} label={r.requestNo} className="font-medium" />
                      <span className="text-text-tertiary"> · {enumLabel(t, 'supportCategory', r.category)} · </span>
                      <AdminUserLink id={r.userId} label={r.userEmail} />
                      <p className="line-clamp-1 text-text-secondary">{r.messagePreview}</p>
                    </div>
                    <AdminStatusDot group="supportStatus" value={r.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-4 text-sm text-text-tertiary">
                {t('admin_order_no_support', 'Bu sipariş için yardım talebi yok.')}
              </p>
            )}
          </AdminSection>
        </div>

        <div className="space-y-6">
          <AdminSection title={t('admin_order_buyer', 'Alıcı')}>
            <div className="space-y-1 text-sm">
              <AdminUserLink id={o.buyerId} label={o.buyerName || o.buyerEmail} className="font-medium" />
              <p className="break-all text-text-tertiary">{o.buyerEmail}</p>
            </div>
          </AdminSection>

          <AdminSection title={t('admin_order_pricing', 'Tutar')}>
            <dl className="space-y-2 text-sm">
              {[
                [t('admin_order_subtotal', 'Ara toplam'), p.subtotal],
                [t('admin_order_campaign', 'Kampanya indirimi'), p.campaignDiscount, true],
                [
                  p.couponCode
                    ? t('admin_order_coupon_code', 'Kupon ({{code}})', { code: p.couponCode })
                    : t('admin_order_coupon', 'Kupon indirimi'),
                  p.couponDiscount,
                  true,
                ],
                [t('admin_order_shipping_fee', 'Kargo ücreti'), p.shippingFee],
                [t('admin_order_seller_shipping', 'Satıcıdan kesilen kargo'), p.sellerShippingCharge],
              ]
                .filter(([, v]) => Number(v) > 0)
                .map(([label, value, negative]) => (
                  <div key={label} className="flex justify-between gap-3">
                    <dt className="text-text-tertiary">{label}</dt>
                    <dd className="tabular-nums text-text-primary">
                      {negative ? '-' : ''}
                      {fmtMoney(value, o.currency)}
                    </dd>
                  </div>
                ))}
              <div className="flex justify-between gap-3 border-t border-border-light pt-2">
                <dt className="font-medium text-text-primary">{t('admin_order_total', 'Toplam')}</dt>
                <dd className="font-semibold tabular-nums text-text-price">{fmtMoney(p.totalAmount, o.currency)}</dd>
              </div>
              {p.shippingFeeRefunded && (
                <p className="text-text-tertiary">{t('admin_order_shipping_refunded', 'Kargo ücreti iade edildi.')}</p>
              )}
            </dl>
          </AdminSection>

          <AdminSection title={t('admin_order_delivery', 'Teslimat')}>
            <AdminFieldGrid columns="">
              {d.shipping ? (
                <>
                  <AdminField label={t('admin_col_status', 'Durum')}>
                    <AdminStatusDot group="shippingStatus" value={d.shipping.status} />
                  </AdminField>
                  <AdminField label={t('admin_shipping_provider', 'Kargo firması')}>
                    {d.shipping.providerName || '-'}
                    {d.shipping.trackingNumber && (
                      <span className="block tabular-nums text-text-tertiary">
                        {d.shipping.trackingUrl ? (
                          <a
                            href={d.shipping.trackingUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-text-link hover:underline"
                          >
                            {d.shipping.trackingNumber}
                          </a>
                        ) : (
                          d.shipping.trackingNumber
                        )}
                      </span>
                    )}
                  </AdminField>
                  <AdminField label={t('admin_shipping_dates', 'Yola çıkış / teslim')}>
                    <span className="tabular-nums">
                      {fmtDateTime(d.shipping.inTransitAt)} / {fmtDateTime(d.shipping.deliveredAt)}
                    </span>
                  </AdminField>
                </>
              ) : (
                <AdminField label={t('admin_order_meetup', 'Elden teslim')}>{d.meetupLocation || '-'}</AdminField>
              )}
              {d.shippingCity && <AdminField label={t('admin_order_city', 'Şehir')}>{d.shippingCity}</AdminField>}
              <AdminField label={t('admin_order_payment_ref', 'Ödeme referansı')}>
                <span className="break-all tabular-nums">{d.paymentReference || '-'}</span>
                {d.paymentProviderName && <span className="block text-text-tertiary">{d.paymentProviderName}</span>}
              </AdminField>
              {d.completedAt && (
                <AdminField label={t('admin_order_completed', 'Tamamlandı')}>{fmtDateTime(d.completedAt)}</AdminField>
              )}
            </AdminFieldGrid>
          </AdminSection>
        </div>
      </div>
    </div>
  );
};

export default AdminOrderDetailPage;
