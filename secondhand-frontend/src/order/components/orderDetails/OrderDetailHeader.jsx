import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowLeft, Pencil } from 'lucide-react';
import Button from '../../../common/components/ui/Button.jsx';
import { inputNormal } from '../../../common/components/forms/inputStyles.js';
import { formatLongDate } from '../../../common/formatters.js';
import { ORDER_LIMITS } from '../../constants/orderUiConstants.js';
import { getOrderTitle } from '../../utils/orderDisplay.js';

/** Back link, title, order number and date. The buyer can give the order a name of their own. */
const OrderDetailHeader = ({ order, listPath, canRename, onRename, isSaving }) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(null);
  const save = async (event) => {
    event.preventDefault();
    if (await onRename(draft)) setDraft(null);
  };

  const facts = [
    order.orderNumber && t('order_number_line', { defaultValue: 'Sipariş no {{number}}', number: order.orderNumber }),
    order.createdAt && formatLongDate(order.createdAt),
    order.deliveryMethod === 'SAFE_MEETUP'
      ? t('orders_ui_delivery_meetup', 'Güvenli buluşma')
      : t('orders_ui_delivery_cargo', 'Kargo'),
  ].filter(Boolean);

  return (
    <header>
      <Link
        to={listPath}
        className="-ml-1 inline-flex min-h-10 items-center gap-2 rounded-sm px-1 text-sm font-semibold text-text-tertiary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
        {t('orders', 'Siparişler')}
      </Link>
      {draft !== null ? (
        <form onSubmit={save} className="mt-2 flex max-w-2xl flex-wrap items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setDraft(null);
            }}
            aria-label={t('order_name', 'Sipariş adı…')}
            placeholder={t('order_name', 'Sipariş adı…')}
            maxLength={ORDER_LIMITS.ORDER_NAME_MAX_LENGTH}
            className={`${inputNormal} h-11 min-w-0 flex-1 basis-60`}
            autoFocus
          />
          <Button type="submit" size="lg" disabled={isSaving}>
            {isSaving ? t('saving', 'Kaydediliyor...') : t('save', 'Kaydet')}
          </Button>
          <Button variant="ghost" size="lg" onClick={() => setDraft(null)} disabled={isSaving}>
            {t('cancel', 'İptal')}
          </Button>
        </form>
      ) : (
        <div className="mt-2 flex items-start gap-2">
          <h1 className="min-w-0 text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
            {getOrderTitle(order, t)}
          </h1>
          {canRename && (
            <Button
              variant="ghost"
              className="w-10 shrink-0 !px-0"
              onClick={() => setDraft(order.name || '')}
              aria-label={t('edit_order_name', 'Sipariş adını düzenle')}
            >
              <Pencil className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            </Button>
          )}
        </div>
      )}
      <p className="mt-2 text-base tabular-nums text-text-tertiary">{facts.join(' · ')}</p>
    </header>
  );
};

export default OrderDetailHeader;
