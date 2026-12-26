import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Award, Ban, Flag, MoreHorizontal, Pencil, ShieldCheck, Star } from 'lucide-react';
import ContactSellerButton from '../../chat/components/ContactSellerButton.jsx';
import ComplaintButton from '../../complaint/components/ComplaintButton.jsx';
import { FollowButton, FollowStats } from '../../follow/index.js';
import { formatDate } from '../../common/formatters.js';
import { buttonClasses } from '../../common/components/ui/Button.jsx';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import { formatNumber } from '../../common/utils/locale.js';
import { useBlockUser } from '../hooks/useBlocking.js';

const MENU_ITEM =
  'flex min-h-10 cursor-pointer items-center gap-2.5 rounded px-3 text-sm font-medium text-text-primary outline-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-background-secondary data-[disabled]:text-text-tertiary';

const formatRating = (value) => formatNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const ProgressRow = ({ label, value, met, pct, hint }) => (
  <div className="min-w-0">
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-text-secondary">{label}</span>
      <span className="shrink-0 font-semibold tabular-nums text-text-primary">{value}</span>
    </div>
    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary-200" aria-hidden>
      <div
        className={`h-full rounded-full ${met ? 'bg-status-success' : 'bg-text-primary'}`}
        style={{ width: `${pct}%` }}
      />
    </div>
    {hint && <p className="mt-1.5 text-sm text-text-tertiary">{hint}</p>}
  </div>
);

/** Owner-only progress towards the "Great seller" badge. */
export const GreatSellerProgress = ({ greatSeller }) => {
  const { t } = useTranslation();
  const pct = (value, target) => Math.min(100, ((value || 0) / (target || 1)) * 100);
  const minRating = greatSeller.minimumAverageRating ?? 4.7;
  const avg = greatSeller.averageRating ?? 0;
  const minTry = Number(greatSeller.minUnitPriceThreshold ?? 1500);
  const earned = Boolean(greatSeller.eligible);
  return (
    <section className="rounded-lg border border-border-light bg-background-primary p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1">
        <h2 className="text-lg font-semibold text-text-primary">
          {earned
            ? t('great_seller_earned', 'Harika satıcı rozetin var')
            : t('great_seller_milestones', 'Harika satıcı rozetine doğru')}
        </h2>
        <p className="text-sm text-text-tertiary">
          {t('great_seller_window', {
            defaultValue: 'Son {{days}} gün, yalnızca sen görürsün',
            days: greatSeller.rollingWindowDays ?? 60,
          })}
        </p>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-x-10 gap-y-5 sm:grid-cols-3">
        <ProgressRow
          label={t('sales', 'Satış')}
          value={`${greatSeller.qualifyingSalesLastWindow ?? 0} / ${greatSeller.qualifyingSalesTarget ?? 0}`}
          met={greatSeller.salesMet}
          pct={pct(greatSeller.qualifyingSalesLastWindow, greatSeller.qualifyingSalesTarget)}
          hint={t('great_seller_sales_hint', {
            defaultValue: 'Birim fiyatı en az {{amount}} TL olan satışlar',
            amount: formatNumber(minTry),
          })}
        />
        <ProgressRow
          label={t('distinct_reviewers', 'Farklı değerlendiren')}
          value={`${greatSeller.distinctReviewerCount ?? 0} / ${greatSeller.distinctReviewerTarget ?? 0}`}
          met={greatSeller.reviewersMet}
          pct={pct(greatSeller.distinctReviewerCount, greatSeller.distinctReviewerTarget)}
        />
        <ProgressRow
          label={t('average_rating', 'Ortalama puan')}
          value={`${formatRating(avg)} / ${formatRating(minRating)}`}
          met={greatSeller.ratingMet}
          pct={greatSeller.ratingMet ? 100 : pct(avg, minRating)}
        />
      </div>
    </section>
  );
};

export const UserProfileHeaderSkeleton = () => (
  <div className="flex items-center gap-5" aria-hidden>
    <Skeleton className="h-20 w-20 shrink-0 rounded-full" />
    <div className="flex-1 space-y-2.5">
      <Skeleton className="h-8 w-56 max-w-full" />
      <Skeleton className="h-5 w-80 max-w-full" />
    </div>
  </div>
);

/** Rare actions on another member; the report dialog lives outside the menu, which unmounts when it closes. */
const MemberMenu = ({ user, fullName }) => {
  const { t } = useTranslation();
  const blockMutation = useBlockUser();
  return (
    <ComplaintButton targetUserId={user.id} targetUserName={fullName} targetUser={user}>
      {(openReport) => (
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              aria-label={t('listing_card_menu', 'Diğer işlemler')}
              className={`${buttonClasses('secondary', 'lg')} w-11 !px-0`}
            >
              <MoreHorizontal className="h-5 w-5" strokeWidth={1.5} aria-hidden />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="z-tooltip min-w-52 rounded-md border border-border bg-background-primary p-1.5 shadow-md"
            >
              <DropdownMenu.Item className={MENU_ITEM} onSelect={openReport}>
                <Flag className="h-4 w-4 shrink-0 text-text-tertiary" strokeWidth={1.5} aria-hidden />
                {t('report', 'Şikayet Et')}
              </DropdownMenu.Item>
              <DropdownMenu.Item
                className={MENU_ITEM}
                disabled={blockMutation.isPending}
                onSelect={() => blockMutation.mutate(user.id)}
              >
                <Ban className="h-4 w-4 shrink-0 text-text-tertiary" strokeWidth={1.5} aria-hidden />
                {t('block_user', 'Kullanıcıyı engelle')}
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )}
    </ComplaintButton>
  );
};

const UserProfileHeader = ({ user, isOwnProfile, reviewStats, greatSeller }) => {
  const { t } = useTranslation();
  const name = user.name || '';
  const surname = user.surname || '';
  const initials = `${name[0] || ''}${surname[0] || ''}`.toUpperCase() || 'U';
  const fullName = `${name} ${surname}`.trim() || t('marketplace_member', 'Pazar yeri üyesi');
  const memberSince = formatDate(user.accountCreationDate);
  const reviewCount = Number(reviewStats?.totalReviews ?? 0);
  const isGreatSeller = Boolean(greatSeller?.eligible);

  return (
    <section className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between" aria-label={fullName}>
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
        <span
          aria-hidden
          className="flex h-20 w-20 shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-secondary-200 text-3xl font-semibold text-text-primary"
        >
          {user.profilePicture ? (
            <img src={user.profilePicture} alt="" className="h-full w-full object-cover" />
          ) : (
            initials
          )}
        </span>
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">{fullName}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-base text-text-secondary">
            {reviewCount > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <Star className="h-4 w-4 fill-status-warning text-status-warning" strokeWidth={1.5} aria-hidden />
                <span className="font-semibold tabular-nums text-text-primary">
                  {formatRating(reviewStats.averageRating)}
                </span>
                {t('review_count', { defaultValue: '{{total}} değerlendirme', total: formatNumber(reviewCount) })}
              </span>
            ) : (
              <span>{t('no_reviews_yet', 'Henüz değerlendirme yok')}</span>
            )}
            <FollowStats userId={user.id} />
            {memberSince && (
              <span>{t('member_since_date', { defaultValue: '{{date}} tarihinden beri üye', date: memberSince })}</span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-medium text-text-secondary">
            {isGreatSeller && (
              <span className="inline-flex items-center gap-1.5">
                <Award className="h-4 w-4 text-status-warning" strokeWidth={1.5} aria-hidden />
                {t('great_seller', 'Harika Satıcı')}
              </span>
            )}
            {user.accountVerified && (
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-status-success" strokeWidth={1.5} aria-hidden />
                {t('verified_account', 'Doğrulanmış hesap')}
              </span>
            )}
            {isOwnProfile && (
              <span className="font-normal text-text-tertiary">
                {t('public_view', 'Başkaları profilini böyle görüyor.')}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2.5">
        {isOwnProfile ? (
          <Link to={ROUTES.PROFILE} className={buttonClasses('secondary', 'lg')}>
            <Pencil className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {t('edit_profile', 'Profili düzenle')}
          </Link>
        ) : (
          <>
            <ContactSellerButton
              listing={{
                id: `user-chat-${user.id}`,
                title: `${t('chat_with', 'Sohbet:')} ${fullName}`,
                sellerId: user.id,
                sellerName: name,
                sellerSurname: surname,
                canSendMessage: user.canSendMessage,
              }}
              isDirectChat
              size="lg"
              label={t('send_message', 'Mesaj gönder')}
            />
            <FollowButton userId={user.id} size="lg" variant="secondary" />
            <MemberMenu user={user} fullName={fullName} />
          </>
        )}
      </div>
    </section>
  );
};

export default UserProfileHeader;
