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
const LINK_BASE =
  'rounded text-left text-secondary-300 transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary-300 disabled:opacity-50';
const LINK = `text-sm ${LINK_BASE}`;
const LEGAL_LINK = `text-xs ${LINK_BASE}`;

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
      <PageContainer className="py-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <BrandMark size="sm" tone="inverse" />

          <nav aria-label={t('footer_nav', 'Alt menü')} className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <Link to={ROUTES.LISTINGS} className={LINK}>
              {t('all_listings', 'Tüm ilanlar')}
            </Link>
            <Link to={ROUTES.LISTINGS_PREFILTER} className={LINK}>
              {t('categories', 'Kategoriler')}
            </Link>
            <Link to={ROUTES.FORUM} className={LINK}>
              {t('footer_forum', 'Forum')}
            </Link>
            <Link to={ROUTES.LISTINGS_PREFILTER_CREATE} className={LINK}>
              {t('prefilter_title_create', 'İlan ver')}
            </Link>
            <Link to={ROUTES.FEES} className={LINK}>
              {t('fees_title', 'Komisyon ve ücretler')}
            </Link>
            <Link to={ROUTES.ABOUT} className={LINK}>
              {t('footer_about', 'Hakkımızda')}
            </Link>
            {isAuthenticated && (
              <Link to={ROUTES.SUPPORT_REQUESTS} className={LINK}>
                {t('support_my_title', 'Yardım taleplerim')}
              </Link>
            )}
          </nav>
        </div>

        <div className="mt-4 flex flex-col gap-2 border-t border-primary-600 pt-3.5 text-xs text-secondary-400 sm:flex-row sm:items-center sm:justify-between">
          <p className="tabular-nums">
            &copy; {new Date().getFullYear()} secondHand. {t('footer_rights', 'Tüm hakları saklıdır.')}
          </p>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {Object.values(AGREEMENT_TYPES).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => openLegalDocument(type)}
                disabled={loadingType === type}
                className={LEGAL_LINK}
              >
                {agreementLabel(t, type)}
              </button>
            ))}
          </div>
        </div>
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
