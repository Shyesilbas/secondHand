import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Alert } from '../../common/components/ui/index.js';
import { formatDateTime } from '../../common/formatters.js';
import { ROUTES } from '../../common/constants/routes.js';
import { useMyRestriction } from '../hooks/useComplaints.js';

/**
 * Shown to a user under a moderation restriction: what is blocked, until when, and the message the
 * team wrote, with a link to the restrictions page (details and appeal). Renders nothing otherwise.
 */
const RestrictionBanner = () => {
  const { t } = useTranslation();
  const { data } = useMyRestriction();
  if (!data?.restricted) return null;

  const blocked = [
    !data.canSendMessages && t('restriction_messages', 'mesaj gönderme'),
    !data.canCreateListings && t('restriction_listings', 'ilan yayınlama'),
    !data.canMakeOffers && t('restriction_offers', 'teklif verme'),
    !data.canCheckout && t('restriction_checkout', 'satın alma'),
  ]
    .filter(Boolean)
    .join(', ');

  const headline = data.permanent
    ? t('restriction_permanent', 'Topluluk kurallarını ihlal ettiğiniz için hesabınız kalıcı olarak yasaklandı.')
    : t('restriction_temporary', 'Hesabınız {{until}} tarihine kadar kısıtlandı. Kısıtlanan işlemler: {{blocked}}.', {
        until: formatDateTime(data.bannedUntil),
        blocked,
      });
  const latest = data.sanctions?.[0]?.userMessage;

  return (
    <Alert
      type="warning"
      message={
        <>
          <span className="block">{headline}</span>
          {latest && <span className="mt-1 block">{latest}</span>}
        </>
      }
      action={
        <Link to={ROUTES.MY_RESTRICTIONS} className="whitespace-nowrap text-sm text-text-link hover:underline">
          {t('restriction_details', 'Ayrıntılar ve itiraz')}
        </Link>
      }
    />
  );
};

export default RestrictionBanner;
