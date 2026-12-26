import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../../common/constants/routes.js';

/** What publishing costs: a creation fee for fee-bearing types, a commission on sale for the rest. */
const PublishTerms = ({ requiresListingFee }) => {
  const { t } = useTranslation();
  return (
    <div>
      <h2 className="text-xl font-semibold tracking-tight text-text-primary">
        {requiresListingFee ? t('publish_fee_first', 'Önce ilan ücreti') : t('publish_is_free', 'Yayınlamak ücretsiz')}
      </h2>
      <p className="mt-2 text-sm text-text-secondary">
        {requiresListingFee
          ? t(
              'listing_fee_note',
              'Bu ilan türü için yayınlamadan önce ilan oluşturma ücreti ödenir; satışta komisyon kesilmez.',
            )
          : t(
              'listing_commission_note',
              'Bu ilan türünde ilan ücreti alınmaz. Satış gerçekleşince tutara göre komisyon kesilir.',
            )}
      </p>
      <Link
        to={ROUTES.FEES}
        className="mt-2 inline-block rounded text-sm font-semibold text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        {t('fees_title', 'Komisyon ve ücretler')}
      </Link>
    </div>
  );
};

export default PublishTerms;
