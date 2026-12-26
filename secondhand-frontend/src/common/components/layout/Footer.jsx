import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useAuthState } from '../../../auth/AuthContext.jsx';
import { AGREEMENT_TYPES, agreementLabel } from '../../../agreements/agreements.js';
import { agreementsQuery } from '../../../agreements/hooks/useAgreements.js';
import { useNotification } from '../../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../utils/errorUtils.js';
import { ROUTES } from '../../constants/routes.js';
import BrandMark from './BrandMark.jsx';
import PageContainer from './PageContainer.jsx';

const AgreementModal = lazy(() => import('../../../agreements/components/AgreementModal.jsx'));

// The footer sits on a dark surface in both color schemes, so it uses the light end of the secondary scale
// instead of the text-text-* tokens, which are tuned for light surfaces and fall below 4.5:1 here.
const LINK = 'rounded text-left text-sm text-secondary-300 transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-300 disabled:opacity-50';

const FooterColumn = ({ title, children }) => (
  <div>
    <h2 className="text-sm font-semibold text-white">{title}</h2>
    <ul className="mt-3 space-y-2.5">{children}</ul>
  </div>
);

const FooterLink = ({ to, children }) => <li><Link to={to} className={LINK}>{children}</Link></li>;

const Footer = () => {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuthState();
  const { showError } = useNotification();
  const queryClient = useQueryClient();
  const [loadingType, setLoadingType] = useState(null);
  const [openAgreement, setOpenAgreement] = useState(null);

  // The texts are long and rarely read, so they are requested on the first click instead of on every page.
  const openLegalDocument = async (type) => {
    const failed = t('footer_document_failed', 'Belge açılamadı. Lütfen tekrar dene.');
    setLoadingType(type);
    try {
      const agreements = await queryClient.fetchQuery(agreementsQuery);
      const agreement = agreements?.find((a) => a.agreementType === type);
      if (agreement) setOpenAgreement(agreement);
      else showError(null, failed, { toast: true });
    } catch (err) {
      showError(null, getErrorMessage(err, failed), { toast: true });
    } finally {
      setLoadingType(null);
    }
  };

  return (
    <footer className="bg-background-dark text-secondary-300">
      <PageContainer className="py-10">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 lg:grid-cols-6">
          <div className="col-span-2 md:col-span-4 lg:col-span-2">
            <BrandMark tone="inverse" />
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-secondary-400">
              {t('hero.subtitle_short', 'Ödemen, ürünü teslim aldığını onaylayana kadar güvencede kalır.')}
            </p>
          </div>

          <FooterColumn title={t('footer_explore', 'Keşfet')}>
            <FooterLink to={ROUTES.LISTINGS}>{t('all_listings', 'Tüm ilanlar')}</FooterLink>
            <FooterLink to={ROUTES.LISTINGS_PREFILTER}>{t('categories', 'Kategoriler')}</FooterLink>
            <FooterLink to={ROUTES.FORUM}>{t('footer_forum', 'Forum')}</FooterLink>
          </FooterColumn>

          <FooterColumn title={t('footer_selling', 'Satış')}>
            <FooterLink to={ROUTES.LISTINGS_PREFILTER_CREATE}>{t('prefilter_title_create', 'İlan ver')}</FooterLink>
            <FooterLink to={ROUTES.FEES}>{t('fees_title', 'Komisyon ve ücretler')}</FooterLink>
          </FooterColumn>

          <FooterColumn title={t('footer_company', 'Kurumsal')}>
            <FooterLink to={ROUTES.ABOUT}>{t('footer_about', 'Hakkımızda')}</FooterLink>
            {isAuthenticated && <FooterLink to={ROUTES.SUPPORT_REQUESTS}>{t('support_my_title', 'Yardım taleplerim')}</FooterLink>}
          </FooterColumn>

          <FooterColumn title={t('footer_legal', 'Yasal')}>
            {Object.values(AGREEMENT_TYPES).map((type) => (
              <li key={type}>
                <button type="button" onClick={() => openLegalDocument(type)} disabled={loadingType === type} className={LINK}>
                  {agreementLabel(t, type)}
                </button>
              </li>
            ))}
          </FooterColumn>
        </div>

        <p className="mt-10 border-t border-primary-600 pt-5 text-xs tabular-nums text-secondary-400">
          &copy; {new Date().getFullYear()} secondHand. {t('footer_rights', 'Tüm hakları saklıdır.')}
        </p>
      </PageContainer>

      {openAgreement && (
        <Suspense fallback={null}>
          <AgreementModal agreement={openAgreement} open onClose={() => setOpenAgreement(null)} readOnly />
        </Suspense>
      )}
    </footer>
  );
};

export default Footer;
