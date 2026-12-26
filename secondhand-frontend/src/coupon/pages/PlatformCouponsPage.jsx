import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Ticket } from 'lucide-react';
import PageContainer from '@/common/components/layout/PageContainer';
import { ROUTES } from '../../common/constants/routes.js';
import { formatCurrency, formatDateTime, formatLongDate } from '../../common/formatters.js';
import { couponService } from '../../cart/services/couponService.js';
import { formatCouponDiscount } from '../utils/couponUiFormat.js';
import { SkeletonList } from '../../common/components/ui/Skeleton.jsx';
import { EmptyState, ErrorState, PageHeader, Tabs } from '../../common/components/ui/index.js';
import { buttonClasses } from '../../common/components/ui/Button.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { SECOND_MS } from '../../common/constants/time.js';

const TABS = Object.freeze({ ACTIVE: 'active', PARTICIPATED: 'participated' });

const sortActive = (list) => [...list].sort((a, b) => String(a.code).localeCompare(String(b.code)));

const CouponCode = ({ children }) => (
  <span className="inline-flex rounded-full bg-background-tertiary px-3 py-1 text-sm font-bold tracking-wide text-text-primary">
    {children}
  </span>
);

/** A usable coupon: the discount leads, then what it is for, its code and the limits. */
const CouponRow = ({ coupon }) => {
  const { t } = useTranslation();
  const limits = [
    coupon.usageLimitPerUser != null
      ? `${t('kupon_kalan_hakkin', 'Kalan hakkın')}: ${coupon.usageRemainingPerUser ?? '—'} / ${coupon.usageLimitPerUser}`
      : null,
    coupon.endsAt ? `${t('kupon_son_gun', 'Son kullanım')}: ${formatDateTime(coupon.endsAt)}` : t('s_re_s_n_r_yok'),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className="flex flex-col gap-x-8 gap-y-3 py-6 sm:flex-row sm:items-center">
      <p className="shrink-0 text-2xl font-bold tabular-nums tracking-tight text-text-price sm:w-40">
        {formatCouponDiscount(coupon)}
      </p>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-bold text-text-primary">{coupon.title?.trim() || coupon.code}</h2>
        {coupon.description?.trim() && (
          <p className="mt-0.5 line-clamp-2 text-sm text-text-secondary">{coupon.description.trim()}</p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
          <CouponCode>{coupon.code}</CouponCode>
          <span className="text-sm tabular-nums text-text-tertiary">{limits}</span>
        </div>
      </div>
      <Link to={ROUTES.CHECKOUT} className={`${buttonClasses('soft')} shrink-0 self-start sm:self-center`}>
        {t('kupon_odemeye_git', 'Ödemeye git')}
      </Link>
    </li>
  );
};

/** One past use: coupon, date and order on the left, the saved amount on the right. */
const RedemptionRow = ({ row }) => {
  const { t } = useTranslation();
  const saved = Number(row.discountAmount) || 0;
  return (
    <li className="flex items-center justify-between gap-4 py-5 sm:gap-8">
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-text-primary sm:text-lg">
          {row.couponTitle?.trim() || row.couponCode}
        </h2>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-text-tertiary">
          <CouponCode>{row.couponCode}</CouponCode>
          {row.redeemedAt && <span className="tabular-nums">{formatLongDate(row.redeemedAt)}</span>}
          {row.orderId != null ? (
            <Link
              to={ROUTES.MY_ORDER_DETAIL(encodeURIComponent(String(row.orderId)))}
              className="rounded-sm font-semibold text-text-link hover:text-text-linkHover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              #{row.orderNumber || row.orderId}
            </Link>
          ) : (
            <span>{t('ba_l_sipari_yok')}</span>
          )}
        </div>
      </div>
      <p className="shrink-0 text-right text-lg font-bold tabular-nums tracking-tight text-text-primary">
        <span className="sr-only">{t('kupon_tasarruf_sutunu', 'Tasarruf')}: </span>
        {saved > 0 ? formatCurrency(saved) : '—'}
      </p>
    </li>
  );
};

const PlatformCouponsPage = () => {
  const { t } = useTranslation();
  const [tab, setTab] = useState(TABS.ACTIVE);
  const activeQ = useQuery({
    queryKey: QUERY_KEYS.coupons.active,
    queryFn: () => couponService.active(),
    select: (d) => (Array.isArray(d) ? sortActive(d) : []),
    staleTime: 30 * SECOND_MS,
  });
  const participationsQ = useQuery({
    queryKey: QUERY_KEYS.coupons.redemptions,
    queryFn: () => couponService.redemptions(),
    select: (d) => (Array.isArray(d) ? d : []),
    staleTime: 30 * SECOND_MS,
  });
  const isActiveTab = tab === TABS.ACTIVE;
  const current = isActiveTab ? activeQ : participationsQ;
  const list = current.data ?? [];
  // Sum of the discount each redemption snapshotted at checkout (backend is the source of truth).
  const totalSavings = (participationsQ.data ?? []).reduce((sum, row) => sum + (Number(row.discountAmount) || 0), 0);

  let body;
  if (current.isLoading) {
    body = (
      <div aria-busy="true">
        <SkeletonList />
      </div>
    );
  } else if (current.error) {
    body = (
      <ErrorState
        title={t('coupons_load_failed', 'Kuponlar yüklenemedi.')}
        description={getErrorMessage(current.error, t('coupons_load_failed', 'Kuponlar yüklenemedi.'))}
        onRetry={current.refetch}
      />
    );
  } else if (list.length === 0) {
    body = (
      <EmptyState
        icon={Ticket}
        title={
          isActiveTab ? t('u_an_size_atanm_kullan_labilir_kupon_yok') : t('hen_z_bir_sipari_te_kupon_kullanmad_n_z')
        }
      />
    );
  } else {
    body = (
      <ul className="divide-y divide-border-light">
        {isActiveTab
          ? list.map((c) => <CouponRow key={c.id} coupon={c} />)
          : list.map((row) => <RedemptionRow key={row.redemptionId} row={row} />)}
      </ul>
    );
  }

  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer className="pb-16 pt-8">
        <PageHeader
          title={t('platform_kuponlar')}
          subtitle={t('kupon_alt_baslik', 'Kullanabileceğin kodlar ve geçmiş kullanımların')}
          actions={
            <Tabs
              variant="segmented"
              ariaLabel={t('platform_kuponlar')}
              activeKey={tab}
              onChange={setTab}
              items={[
                { key: TABS.ACTIVE, label: t('kullan_labilir') },
                { key: TABS.PARTICIPATED, label: t('kulland_klar_m') },
              ]}
            />
          }
        />

        {totalSavings > 0 && (
          <section className="mt-8 rounded-lg border border-border-light bg-background-primary p-6 sm:p-8">
            <p className="text-base font-semibold text-text-secondary">
              {t('kupon_toplam_tasarruf', 'Kuponlarla tasarrufun')}
            </p>
            <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-text-primary">
              {formatCurrency(totalSavings)}
            </p>
          </section>
        )}

        <div className="mt-4">{body}</div>
      </PageContainer>
    </div>
  );
};

export default PlatformCouponsPage;
