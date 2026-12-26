import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Send } from 'lucide-react';
import { Alert, Button, ErrorState, PageHeader, Skeleton } from '../../common/components/ui/index.js';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { ROUTES } from '../../common/constants/routes.js';
import { adminApi } from '../services/adminApi.js';
import { useAdminMutation, useAdminSupportDetail } from '../hooks/useAdminQueries.js';
import { enumLabel } from '../constants/adminLabels.js';
import { fmtDateTime, fmtMoney, fullName } from '../utils/adminFormat.js';
import AdminSection, { AdminField, AdminFieldGrid } from '../components/AdminSection.jsx';
import AdminStatusDot from '../components/AdminStatusDot.jsx';
import AdminTaskStrip from '../components/AdminTaskStrip.jsx';
import AdminPaymentRow from '../components/AdminPaymentRow.jsx';
import AdminSanctionList from '../components/AdminSanctionList.jsx';
import AdminSanctionModal from '../components/AdminSanctionModal.jsx';
import { AdminListingLink, AdminOrderLink, AdminUserLink, adminLinkClass } from '../components/AdminEntityLink.jsx';

const MIN_RESPONSE = 10;

const AdminSupportDetailPage = () => {
  const { requestId } = useParams();
  const { t } = useTranslation();
  const { showSuccess } = useNotification();
  const detail = useAdminSupportDetail(requestId);
  const [response, setResponse] = useState('');
  const [sanctionOpen, setSanctionOpen] = useState(false);

  const resolve = useAdminMutation(() => adminApi.resolveSupportRequest(requestId, response.trim()), {
    onSuccess: () => {
      setResponse('');
      showSuccess(
        t('admin_support_resolved_title', 'Yanıt gönderildi'),
        t('admin_support_resolved', 'Talep kapatıldı, kullanıcı bilgilendirildi.'),
      );
    },
  });

  if (detail.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (detail.isError) {
    return (
      <ErrorState
        description={getErrorMessage(detail.error, t('admin_support_load_error', 'Talep yüklenemedi.'))}
        onRetry={() => detail.refetch()}
      />
    );
  }

  const d = detail.data;
  const s = d.summary;
  const resolved = s.status === 'RESOLVED';
  const requester = d.requester;

  return (
    <div className="space-y-6">
      <PageHeader
        back={
          <Link
            to={ROUTES.ADMIN_SUPPORT}
            className="inline-flex items-center gap-1 text-sm text-text-secondary hover:text-text-primary"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {t('admin_support_title', 'Yardım talepleri')}
          </Link>
        }
        title={s.requestNo}
        badge={<AdminStatusDot group="supportStatus" value={s.status} />}
        subtitle={`${enumLabel(t, 'supportCategory', s.category)} · ${fmtDateTime(s.createdAt)}`}
      />

      <AdminTaskStrip task={s.task} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <AdminSection title={t('admin_support_message', 'Kullanıcının mesajı')}>
            <p className="whitespace-pre-wrap text-sm text-text-primary">{d.message}</p>
          </AdminSection>

          <AdminSection title={t('admin_support_items_title', 'Seçilen kalemler')} padding="none">
            {d.items?.length ? (
              <ul className="divide-y divide-border-light">
                {d.items.map((item) => (
                  <li
                    key={item.orderItemId}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <AdminListingLink id={item.listingId} listingNo={item.listingNo} title={item.listingTitle} />
                      <p className="text-text-tertiary">
                        {t('admin_seller', 'Satıcı')}: <AdminUserLink id={item.sellerId} label={item.sellerEmail} />
                      </p>
                    </div>
                    <span className="tabular-nums text-text-secondary">
                      {item.quantity} x ·{' '}
                      <span className="text-text-price">{fmtMoney(item.totalPrice, d.order?.currency)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-4 text-sm text-text-tertiary">
                {t('admin_support_no_items', 'Kalem seçilmedi (sipariş dışı ödeme kaydı).')}
              </p>
            )}
          </AdminSection>

          {d.payment && (
            <AdminSection title={t('admin_support_payment', 'Ödeme kaydı')} padding="none">
              <ul className="divide-y divide-border-light">
                <AdminPaymentRow payment={d.payment} />
              </ul>
            </AdminSection>
          )}

          {d.appealedSanction && (
            <AdminSanctionList
              sanctions={[d.appealedSanction]}
              title={t('admin_support_appealed_sanction', 'İtiraz edilen kısıtlama')}
            />
          )}

          <AdminSanctionList
            sanctions={d.linkedSanctions}
            title={t('admin_support_linked_sanctions', 'Bu talepten uygulanan kısıtlamalar')}
            emptyText={t('admin_support_no_sanctions', 'Bu talepten kısıtlama uygulanmadı.')}
            actions={
              <Button variant="secondary" size="sm" onClick={() => setSanctionOpen(true)}>
                {t('admin_support_sanction_requester', 'Talep sahibini kısıtla')}
              </Button>
            }
          />

          <AdminSection
            title={resolved ? t('admin_support_answer', 'Verilen yanıt') : t('admin_support_reply', 'Yanıtla ve kapat')}
          >
            {resolved ? (
              <div className="space-y-2">
                <p className="whitespace-pre-wrap text-sm text-text-primary">{d.adminResponse}</p>
                <p className="text-sm text-text-tertiary">
                  {d.handledByAdminName} · {fmtDateTime(s.resolvedAt)}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <textarea
                  rows={5}
                  maxLength={2000}
                  value={response}
                  onChange={(e) => setResponse(e.target.value)}
                  className={inputNormal}
                  aria-label={t('admin_support_reply', 'Yanıtla ve kapat')}
                  placeholder={t(
                    'admin_support_reply_ph',
                    'Kullanıcıya bildirim olarak iletilecek yanıt (en az 10 karakter)',
                  )}
                />
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm tabular-nums text-text-tertiary">{response.trim().length} / 2000</span>
                  <Button
                    size="sm"
                    disabled={resolve.isPending || response.trim().length < MIN_RESPONSE}
                    onClick={() => resolve.mutate()}
                  >
                    <Send className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                    {resolve.isPending ? t('saving', 'Gönderiliyor...') : t('admin_support_send', 'Yanıtı gönder')}
                  </Button>
                </div>
                {resolve.isError && (
                  <Alert
                    message={getErrorMessage(resolve.error, t('admin_support_resolve_error', 'Yanıt gönderilemedi.'))}
                  />
                )}
              </div>
            )}
          </AdminSection>
        </div>

        <div className="space-y-6">
          <AdminSection title={t('admin_support_requester', 'Talep sahibi')}>
            <div className="space-y-2 text-sm">
              <AdminUserLink
                id={requester.id}
                label={fullName(requester.name, requester.surname)}
                className="font-medium"
              />
              <p className="break-all text-text-tertiary">{requester.email}</p>
              <AdminStatusDot group="accountStatus" value={requester.accountStatus} />
              {d.otherOpenRequestsByUser > 0 && (
                <p>
                  <Link to={`${ROUTES.ADMIN_SUPPORT}?userId=${requester.id}`} className={adminLinkClass}>
                    {t('admin_support_other_open', '{{n}} açık talebi daha var', { n: d.otherOpenRequestsByUser })}
                  </Link>
                </p>
              )}
            </div>
          </AdminSection>

          {d.order && (
            <AdminSection title={t('admin_support_order', 'Sipariş')}>
              <AdminFieldGrid columns="">
                <AdminField label={t('admin_order_no', 'Sipariş no')}>
                  <AdminOrderLink orderNumber={d.order.orderNumber} />
                </AdminField>
                <AdminField label={t('admin_col_status', 'Durum')}>
                  <AdminStatusDot group="orderStatus" value={d.order.status} />
                  <span className="block">
                    <AdminStatusDot group="paymentStatus" value={d.order.paymentStatus} />
                  </span>
                </AdminField>
                <AdminField label={t('admin_order_total', 'Tutar')}>
                  <span className="tabular-nums text-text-price">
                    {fmtMoney(d.order.totalAmount, d.order.currency)}
                  </span>
                  <span className="text-text-tertiary">
                    {' '}
                    · {t('admin_support_items', '{{n}} kalem', { n: d.order.itemCount })}
                  </span>
                </AdminField>
                <AdminField label={t('admin_order_date', 'Sipariş tarihi')}>
                  {fmtDateTime(d.order.createdAt)}
                </AdminField>
              </AdminFieldGrid>
            </AdminSection>
          )}
        </div>
      </div>

      <AdminSanctionModal
        open={sanctionOpen}
        user={requester}
        links={{ supportRequestId: s.id, supportRequestNo: s.requestNo, orderNumber: d.order?.orderNumber }}
        onClose={() => setSanctionOpen(false)}
      />
    </div>
  );
};

export default AdminSupportDetailPage;
