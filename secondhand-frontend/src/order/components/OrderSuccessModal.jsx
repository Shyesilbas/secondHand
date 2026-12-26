import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import { buttonClasses } from '../../common/components/ui/Button.jsx';
import { CheckCircle2, Package, Copy, Check, MapPin, Truck, ShieldCheck } from 'lucide-react';
import { ROUTES } from '../../common/constants/routes.js';
import { formatCurrency, formatDateTime } from '../../common/formatters.js';
import { useRequiredAgreements } from '../../agreements/hooks/useAgreements.js';
import { agreementLabel } from '../../agreements/agreements.js';
import AgreementModal from '../../agreements/components/AgreementModal.jsx';

const DetailRow = ({ label, children }) => (
  <div className="min-w-0">
    <dt className="text-sm text-text-secondary">{label}</dt>
    <dd className="mt-0.5 text-sm font-medium text-text-primary">{children}</dd>
  </div>
);

// Order confirmation, rendered as a page. Values the API did not give us are left out, never invented.
const OrderSuccessModal = ({
  order,
  orderNumber,
  orderDate,
  totalAmount,
  currency = 'TRY',
  shippingAddress,
  deliveryMethod,
  meetupLocation,
  orderItems = [],
  itemsLoading = false,
  sellerOrderCount = 1,
}) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [selectedAgreement, setSelectedAgreement] = useState(null);
  const { requiredAgreements: agreements = [] } = useRequiredAgreements('ONLINE_PAYMENT');
  const isMeetup = deliveryMethod === 'SAFE_MEETUP';
  const isCargo = deliveryMethod === 'CARGO';
  const orderId = order?.id || order?.orderId || null;

  const handleCopyOrderNumber = async () => {
    if (!orderNumber) return;
    try {
      await navigator.clipboard.writeText(String(orderNumber));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked (insecure context, permissions); the number stays visible to copy by hand.
    }
  };

  const heading = isMeetup
    ? t('order_success_meetup_title', 'Buluşma siparişiniz onaylandı')
    : isCargo
      ? t('order_success_cargo_title', 'Siparişiniz hazırlanıyor')
      : t('order_success_generic_title', 'Siparişiniz alındı');
  const description = isMeetup
    ? t(
        'order_success_meetup_body',
        'Ödemeniz güvenli escrow havuzunda güvence altına alındı. Satıcı ile belirlenen noktada görüşebilirsiniz.',
      )
    : t(
        'order_success_cargo_body',
        'Ödemeniz alındı ve güvenli havuza aktarıldı. Satıcı ürününüzü kargoya vermek üzere hazırlıyor.',
      );

  return (
    <div className="w-full overflow-hidden rounded-xl bg-background-primary">
      <div className="px-6 pt-8 text-center sm:px-8 sm:pt-10">
        <span className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-status-success-bg text-status-success-text">
          <CheckCircle2 className="h-8 w-8" strokeWidth={1.5} aria-hidden />
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">{heading}</h1>
        <p className="mx-auto mt-2 max-w-md text-base text-text-secondary">{description}</p>
        {sellerOrderCount > 1 && (
          <p className="mx-auto mt-3 max-w-md text-sm text-text-secondary">
            {t('order_success_split_note', {
              defaultValue:
                'Ürünler {{count}} farklı satıcıdan olduğu için {{count}} ayrı sipariş oluşturuldu. Her satıcı kendi siparişini ayrı kargolar.',
              count: sellerOrderCount,
            })}
          </p>
        )}

        {orderNumber && (
          <div className="mt-4 inline-flex items-center gap-2 text-sm">
            <span className="text-text-secondary">{t('order_success_number', 'Sipariş no')}</span>
            <span className="tabular-nums text-text-primary">#{orderNumber}</span>
            <button
              type="button"
              onClick={handleCopyOrderNumber}
              className="-m-1 rounded-full p-2 text-text-tertiary transition-colors hover:text-text-primary"
              aria-label={t('order_success_copy_number', 'Sipariş numarasını kopyala')}
            >
              {copied ? (
                <Check className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Copy className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>
          </div>
        )}
      </div>

      <div className="space-y-8 p-6 sm:p-8">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {orderDate && (
            <DetailRow label={t('order_success_date', 'Sipariş tarihi')}>
              <span className="tabular-nums">{formatDateTime(orderDate)}</span>
            </DetailRow>
          )}
          <DetailRow label={t('order_success_payment', 'Ödeme durumu')}>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-text-secondary" strokeWidth={1.5} aria-hidden />
              {t('order_success_escrow', 'Escrow korumalı')}
            </span>
          </DetailRow>
          {totalAmount != null && (
            <DetailRow label={t('order_success_amount', 'Tahsil edilen tutar')}>
              <span className="font-bold tabular-nums text-text-price">{formatCurrency(totalAmount, currency)}</span>
            </DetailRow>
          )}
        </dl>

        {(isMeetup || isCargo) && (
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold tracking-tight text-text-primary">
              {isMeetup ? (
                <MapPin className="h-5 w-5 text-text-secondary" strokeWidth={1.5} aria-hidden />
              ) : (
                <Truck className="h-5 w-5 text-text-secondary" strokeWidth={1.5} aria-hidden />
              )}
              {isMeetup
                ? t('order_success_meetup_heading', 'Buluşma ve doğrulama kodu')
                : t('order_success_cargo_heading', 'Teslimat bilgileri')}
            </h2>

            {isMeetup ? (
              <div className="space-y-3 text-sm text-text-secondary">
                {meetupLocation && (
                  <p>
                    <span>{t('order_success_meetup_point', 'Buluşma noktası')}: </span>
                    <span className="font-medium text-text-primary">{meetupLocation}</span>
                  </p>
                )}
                <p>
                  {t(
                    'order_success_meetup_pin',
                    'Satıcı ile buluştuğunuzda ürünü inceleyin. Ürünü sağlam ve tarif edildiği gibi teslim aldıysanız, "Siparişlerim" sayfasındaki 6 haneli doğrulama kodunu satıcıya ileterek satışı onaylayın.',
                  )}
                </p>
                <p className="text-text-tertiary">
                  {t('order_success_meetup_deadline', 'Buluşmayı tamamlamak için 4 iş gününüz var.')}
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                {shippingAddress ? (
                  <div className="rounded-lg bg-background-tertiary px-5 py-4">
                    <p className="font-medium text-text-primary">
                      {shippingAddress.title || t('order_success_address', 'Teslimat adresi')}
                    </p>
                    <p className="mt-0.5 text-text-secondary">{shippingAddress.addressLine}</p>
                    <p className="text-text-tertiary">
                      {shippingAddress.city}
                      {shippingAddress.state ? ` / ${shippingAddress.state}` : ''} {shippingAddress.postalCode}
                    </p>
                  </div>
                ) : (
                  <p className="text-text-tertiary">
                    {t('order_success_saved_address', 'Kayıtlı teslimat adresinize gönderilecektir.')}
                  </p>
                )}
                <p className="text-text-tertiary">
                  {t(
                    'order_success_tracking_note',
                    'Satıcı ürünü kargoya verdiğinde takip numarası sisteme işlenecek ve size SMS/e-posta ile bildirim gönderilecektir.',
                  )}
                </p>
              </div>
            )}
          </section>
        )}

        {itemsLoading && (
          <div className="space-y-2" aria-busy="true">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        )}
        {Array.isArray(orderItems) && orderItems.length > 0 && (
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-xl font-semibold tracking-tight text-text-primary">
                {t('order_success_items', 'Sipariş edilen ürünler')}
              </h2>
              <span className="text-sm tabular-nums text-text-tertiary">
                {t('order_success_items_count', { defaultValue: '{{count}} ürün', count: orderItems.length })}
              </span>
            </div>

            <ul className="divide-y divide-border-light">
              {orderItems.map((item, idx) => {
                const title = item?.listing?.title || t('order_success_item_fallback', 'Ürün');
                const image = item?.listing?.imageUrl || null;
                const itemCurrency = item?.currency || currency;

                return (
                  <li
                    key={item?.id ?? idx}
                    className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-secondary-200">
                        {image ? (
                          <img src={image} alt="" className="h-full w-full object-contain" />
                        ) : (
                          <Package className="h-4 w-4 text-text-muted" strokeWidth={1.5} aria-hidden />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="line-clamp-2 text-base font-semibold text-text-primary">{title}</p>
                        {item?.quantity != null && item?.unitPrice != null && (
                          <p className="text-sm tabular-nums text-text-tertiary">
                            {item.quantity} × {formatCurrency(item.unitPrice, itemCurrency)}
                          </p>
                        )}
                      </div>
                    </div>

                    {item?.totalPrice != null && (
                      <span className="shrink-0 text-base font-bold tabular-nums text-text-primary">
                        {formatCurrency(item.totalPrice, itemCurrency)}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {agreements.length > 0 && (
          <section className="border-t border-border-light pt-6">
            <p className="mb-2 text-sm text-text-tertiary">{t('od_accepted_agreements', 'Onaylanan sözleşmeler')}</p>
            <ul className="space-y-1.5">
              {agreements.map((agreement) => (
                <li key={agreement.agreementId} className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-status-success" strokeWidth={1.5} aria-hidden />
                  <button
                    type="button"
                    onClick={() => setSelectedAgreement(agreement)}
                    className="rounded-sm text-left text-text-link underline-offset-2 transition-colors duration-150 hover:text-text-linkHover hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                  >
                    {agreementLabel(t, agreement.agreementType)}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Link to={ROUTES.LISTINGS} className={buttonClasses('soft', 'lg')}>
            {t('order_success_continue', 'Alışverişe dön')}
          </Link>
          <Link
            to={orderId ? ROUTES.MY_ORDER_DETAIL(orderId) : ROUTES.MY_ORDERS}
            className={buttonClasses('primary', 'lg')}
          >
            {orderId ? t('order_success_view_order', 'Siparişi incele') : t('order_success_my_orders', 'Siparişlerim')}
          </Link>
        </div>
      </div>

      <AgreementModal
        agreement={selectedAgreement}
        open={Boolean(selectedAgreement)}
        onClose={() => setSelectedAgreement(null)}
        isAccepted
      />
    </div>
  );
};

export default OrderSuccessModal;
