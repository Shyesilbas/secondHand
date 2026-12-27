import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import PageContainer from '../../common/components/layout/PageContainer.jsx';
import { buttonClasses } from '../../common/components/ui/buttonStyles.js';
import { ROUTES } from '../../common/constants/routes.js';

/** What the marketplace promises, for guests. Signed-in users know it and go straight to the listings. */
const HeroSection = ({ isAuthenticated }) => {
  const { t } = useTranslation();
  const title = t('hero.title', 'Doğrudan alıcı ve satıcıdan ikinci el.');

  if (isAuthenticated) return <h1 className="sr-only">{title}</h1>;

  return (
    <PageContainer className="pt-4">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">{title}</h1>
          <p className="mt-2 text-base text-text-secondary">
            {t('hero.subtitle_short', 'Ödemen, ürünü teslim aldığını onaylayana kadar güvencede kalır.')}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link to={ROUTES.LISTINGS} className={buttonClasses('primary', 'lg')}>
            {t('explore_listings', 'İlanları keşfet')}
          </Link>
          <Link to={ROUTES.LISTINGS_PREFILTER_CREATE} className={buttonClasses('secondary', 'lg')}>
            {t('create_listing', 'İlan ver')}
          </Link>
        </div>
      </div>
    </PageContainer>
  );
};

export default HeroSection;
