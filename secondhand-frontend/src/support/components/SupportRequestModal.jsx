import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button, Modal, Skeleton } from '../../common/components/ui/index.js';
import { inputError, inputNormal } from '../../common/components/forms/inputStyles.js';
import { FieldError } from '../../common/components/forms/FormPrimitives.jsx';
import { formatCurrency } from '../../common/formatters.js';
import { formatDateTime } from '../../common/utils/dateFormat.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import { useCreateSupportRequest, useMySupportRequests } from '../hooks/useSupportRequests.js';
import {
  SUPPORT_CATEGORIES,
  SUPPORT_MESSAGE_MAX,
  SUPPORT_MESSAGE_MIN,
  SUPPORT_OPEN_STATUSES,
  SUPPORT_SANCTION_CATEGORY,
} from '../supportConstants.js';
import SupportStatusDot from './SupportStatusDot.jsx';

/**
 * Help request about one order or one payment record. The user picks the lines it concerns (an order can
 * hold several), a category and a message; the request reaches an available admin. One open request per
 * record: while one is open, the modal shows it instead of the form.
 *
 * `subject`: { type: 'ORDER' | 'PAYMENT' | 'SANCTION', orderId?, paymentId?, sanctionId?, label, currency,
 *   items: [{ id, title, quantity, totalPrice }], defaultCategory? }. A SANCTION subject is an appeal: no lines,
 *   one fixed category.
 */
const SupportRequestModal = ({ isOpen, onClose, subject }) => {
  const { t } = useTranslation();
  const { showSuccess } = useNotification();
  const isOrder = subject?.type === 'ORDER';
  const isSanction = subject?.type === 'SANCTION';
  const categories = isSanction ? [SUPPORT_SANCTION_CATEGORY] : SUPPORT_CATEGORIES;
  const items = useMemo(() => subject?.items ?? [], [subject]);

  const [category, setCategory] = useState('');
  const [message, setMessage] = useState('');
  const [selected, setSelected] = useState([]);
  const [touched, setTouched] = useState(false);

  const existing = useMySupportRequests(
    isOrder
      ? { orderId: subject?.orderId, size: 5 }
      : isSanction
        ? { sanctionId: subject?.sanctionId, size: 5 }
        : { paymentId: subject?.paymentId, size: 5 },
    { enabled: isOpen && Boolean(subject?.orderId || subject?.paymentId || subject?.sanctionId) },
  );
  const create = useCreateSupportRequest();

  useEffect(() => {
    if (isOpen) {
      setCategory(isSanction ? SUPPORT_SANCTION_CATEGORY[0] : subject?.defaultCategory || '');
      setMessage('');
      setSelected(items.length === 1 ? [items[0].id] : []);
      setTouched(false);
      create.reset();
    }
    // reset only when the dialog opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const openRequest = (existing.data?.content ?? []).find((r) => SUPPORT_OPEN_STATUSES.includes(r.status));
  const pastRequests = (existing.data?.content ?? []).filter((r) => r !== openRequest);

  const trimmed = message.trim();
  // Order requests on several lines must name them; a payment request may be about the payment as a whole.
  const itemsMissing = isOrder && items.length > 1 && selected.length === 0;
  const errors = {
    category: !category ? t('support_err_category', 'Bir kategori seçin.') : null,
    message:
      trimmed.length < SUPPORT_MESSAGE_MIN
        ? t('support_err_message', 'Sorunu en az {{n}} karakterle anlatın.', { n: SUPPORT_MESSAGE_MIN })
        : null,
    items: itemsMissing ? t('support_err_items', 'Talebin ilgili olduğu en az bir ürünü seçin.') : null,
  };
  const invalid = Object.values(errors).some(Boolean);

  const toggle = (id) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const submit = (e) => {
    e.preventDefault();
    setTouched(true);
    if (invalid) return;
    create.mutate(
      {
        subjectType: subject.type,
        orderId: isOrder ? subject.orderId : null,
        paymentId: subject.type === 'PAYMENT' ? subject.paymentId : null,
        sanctionId: isSanction ? subject.sanctionId : null,
        orderItemIds: selected.length ? selected : null,
        category,
        message: trimmed,
      },
      {
        onSuccess: (created) => {
          showSuccess(
            t('support_sent_title', 'Talebiniz alındı'),
            t(
              'support_sent_desc',
              '{{no}} numaralı talebiniz bir yöneticiye iletildi. Yanıt bildirim olarak gelecek.',
              { no: created?.requestNo },
            ),
          );
          onClose();
        },
      },
    );
  };

  const footer = openRequest ? (
    <Button variant="soft" onClick={onClose}>
      {t('close', 'Kapat')}
    </Button>
  ) : (
    <>
      <Button variant="soft" onClick={onClose} disabled={create.isPending}>
        {t('cancel', 'İptal')}
      </Button>
      <Button type="submit" form="support-request-form" disabled={create.isPending || existing.isLoading}>
        {create.isPending ? t('support_sending', 'Gönderiliyor...') : t('support_send', 'Talebi gönder')}
      </Button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={create.isPending ? () => {} : onClose}
      title={
        isSanction
          ? t('support_modal_title_sanction', 'Kısıtlamaya itiraz et')
          : t('support_modal_title', 'Yardım iste')
      }
      description={subject?.label}
      size="md"
      footer={footer}
    >
      {existing.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : openRequest ? (
        <div className="space-y-4 text-sm">
          <p className="text-text-secondary">
            {t(
              'support_already_open',
              'Bu kayıt için açık bir talebiniz var. Yönetici yanıtladığında bildirim alacaksınız.',
            )}
          </p>
          <div className="rounded-lg bg-background-tertiary px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold tabular-nums text-text-primary">{openRequest.requestNo}</span>
              <SupportStatusDot status={openRequest.status} />
            </div>
            <p className="mt-1 whitespace-pre-wrap text-text-secondary">{openRequest.message}</p>
            <p className="mt-1 tabular-nums text-text-tertiary">{formatDateTime(openRequest.createdAt)}</p>
          </div>
          <Link
            to={ROUTES.SUPPORT_REQUESTS}
            onClick={onClose}
            className="font-semibold text-text-link hover:text-text-linkHover"
          >
            {t('support_see_all', 'Tüm yardım taleplerim')}
          </Link>
        </div>
      ) : (
        <form id="support-request-form" onSubmit={submit} noValidate className="space-y-5">
          {items.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-text-primary">
                {isOrder
                  ? t('support_items_label', 'İlgili ürünler')
                  : t('support_items_label_payment', 'İlgili ürünler (isteğe bağlı)')}
                {items.length > 1 && (
                  <span className="ml-1 font-normal tabular-nums text-text-tertiary">
                    {t('support_items_count', '({{s}} / {{n}} seçili)', { s: selected.length, n: items.length })}
                  </span>
                )}
              </legend>
              <div className="divide-y divide-border-light">
                {items.map((item) => (
                  <label key={item.id} className="flex cursor-pointer items-center gap-3 py-3">
                    <input
                      type="checkbox"
                      checked={selected.includes(item.id)}
                      onChange={() => toggle(item.id)}
                      className="h-5 w-5 shrink-0 accent-accent-teal"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-semibold text-text-primary">{item.title}</span>
                      <span className="block text-sm tabular-nums text-text-tertiary">
                        {t('support_item_meta', '{{q}} adet · {{p}}', {
                          q: item.quantity,
                          p: formatCurrency(item.totalPrice, subject.currency),
                        })}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              {touched && <FieldError error={errors.items} />}
            </fieldset>
          )}

          <div>
            <label htmlFor="support-category" className="mb-1.5 block text-sm font-semibold text-text-primary">
              {t('support_category', 'Konu')}
            </label>
            <select
              id="support-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={touched && errors.category ? inputError : inputNormal}
            >
              <option value="">{t('support_category_ph', 'Konu seçin')}</option>
              {categories.map(([value, key, fallback]) => (
                <option key={value} value={value}>
                  {t(key, fallback)}
                </option>
              ))}
            </select>
            {touched && <FieldError error={errors.category} />}
          </div>

          <div>
            <label htmlFor="support-message" className="mb-1.5 block text-sm font-semibold text-text-primary">
              {t('support_message', 'Sorununuzu anlatın')}
            </label>
            <textarea
              id="support-message"
              rows={5}
              maxLength={SUPPORT_MESSAGE_MAX}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={`${touched && errors.message ? inputError : inputNormal} resize-none`}
              placeholder={t(
                'support_message_ph',
                'Ne oldu, ne bekliyorsunuz? Ekibimiz siparişinizin tüm kayıtlarını görerek yanıt verecek.',
              )}
            />
            <div className="mt-1 flex items-start justify-between gap-3">
              {touched ? <FieldError error={errors.message} /> : <span />}
              <span className="text-xs tabular-nums text-text-tertiary">
                {trimmed.length} / {SUPPORT_MESSAGE_MAX}
              </span>
            </div>
          </div>

          {create.isError && (
            <FieldError error={getErrorMessage(create.error, t('support_send_error', 'Talep gönderilemedi.'))} />
          )}

          {pastRequests.length > 0 && (
            <p className="text-sm text-text-tertiary">
              {t('support_past', 'Bu kayıt için daha önce {{n}} talebiniz yanıtlandı.', { n: pastRequests.length })}{' '}
              <Link
                to={ROUTES.SUPPORT_REQUESTS}
                onClick={onClose}
                className="font-semibold text-text-link hover:text-text-linkHover"
              >
                {t('support_see_all', 'Tüm yardım taleplerim')}
              </Link>
            </p>
          )}
        </form>
      )}
    </Modal>
  );
};

export default SupportRequestModal;
