import { useLayoutEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useEnums } from '../../common/hooks/useEnums.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { createFormRegistry, isCreateSelectionComplete } from '../config/listingConfig.js';
import { isSameSelection, readListingDraft, removeListingDraft } from '../utils/listingDraft.js';
import RestrictionBanner from '../../complaint/components/RestrictionBanner.jsx';
import { useMyRestriction } from '../../complaint/hooks/useComplaints.js';
import PageContainer from '../../common/components/layout/PageContainer.jsx';
import { Alert, Button, EmptyState } from '../../common/components/ui/index.js';
import { ROUTES } from '../../common/constants/routes.js';

/** Form only; category + selectors are completed on /listings/prefilter?flow=create */
const CreateListingPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuthState();
  const { showConfirmation } = useNotification();
  const { enums, isLoading: enumsLoading } = useEnums();
  const { data: restriction } = useMyRestriction();
  const creationBlocked = restriction?.canCreateListings === false;

  const st = location.state;
  const listingType = st?.fromListingPrefilter && st?.listingType ? String(st.listingType).toUpperCase() : null;
  const selection = st?.selection && typeof st.selection === 'object' ? st.selection : {};
  const SelectedForm = listingType ? createFormRegistry[listingType] : null;
  const complete = !creationBlocked && Boolean(
    listingType && SelectedForm && isCreateSelectionComplete(listingType, selection, enums),
  );

  // Read once per visit (history entry), before the form mounts and starts saving over it.
  const visit = location.key;
  const [discardedVisit, setDiscardedVisit] = useState(null);
  const [noticeClosedVisit, setNoticeClosedVisit] = useState(null);
  const storedDraft = useMemo(
    // eslint-disable-next-line react-hooks/exhaustive-deps
    () => (user?.id && listingType ? readListingDraft(user.id, listingType) : null), [listingType, user?.id, visit],
  );
  const draft = discardedVisit === visit ? null : storedDraft;

  // Selection rules and the form's catalog lookups read the enums, so wait for them before deciding.
  useLayoutEffect(() => {
    if (enumsLoading || complete) return;
    navigate(ROUTES.LISTINGS_PREFILTER_CREATE, { replace: true });
  }, [complete, enumsLoading, navigate]);

  if (creationBlocked) {
    return <div className="mx-auto max-w-2xl p-6"><RestrictionBanner /></div>;
  }

  if (enumsLoading || !complete || !SelectedForm) {
    return null;
  }

  const discardDraft = () => {
    removeListingDraft(user.id, listingType);
    setDiscardedVisit(visit);
  };

  // The unfinished listing is another item: the seller decides, because a new form would save over it.
  if (draft && !isSameSelection(listingType, draft.selection, selection)
    && isCreateSelectionComplete(listingType, draft.selection, enums)) {
    return (
      <PageContainer className="max-w-2xl py-10">
        <EmptyState
          icon={FileText}
          titleAs="h1"
          title={t('listing_draft_found_title', 'Bu kategoride yarım kalan bir ilanın var')}
          description={t('listing_draft_found_desc', {
            defaultValue: '"{{title}}" ilanını tamamlamadın. Yeni ilana başlarsan yarım kalan bilgiler silinir.',
            title: String(draft.data.title || '').trim() || t('untitled_listing', 'İsimsiz İlan'),
          })}
        >
          <div className="flex flex-col justify-center gap-2 sm:flex-row-reverse">
            <Button
              onClick={() => navigate(ROUTES.CREATE_LISTING, {
                replace: true,
                state: { fromListingPrefilter: true, listingType, selection: draft.selection },
              })}
            >
              {t('listing_draft_resume', 'Kaldığın yerden devam et')}
            </Button>
            <Button variant="secondary" onClick={discardDraft}>{t('listing_draft_start_new', 'Yeni ilana başla')}</Button>
          </div>
        </EmptyState>
      </PageContainer>
    );
  }

  const restored = draft && isSameSelection(listingType, draft.selection, selection) ? draft : null;

  return (
    <div className="w-full">
      {restored && noticeClosedVisit !== visit && (
        <PageContainer className="pt-5">
          <Alert
            type="info"
            message={t('listing_draft_restored', 'Yarım bıraktığın ilan geri yüklendi, kaldığın yerden devam edebilirsin.')}
            action={(
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => showConfirmation(
                    t('listing_draft_restart', 'Baştan başla'),
                    t('listing_draft_restart_confirm', 'Bu ilan için girdiğin bilgiler silinecek. Devam edilsin mi?'),
                    discardDraft,
                    { confirmLabel: t('listing_draft_restart', 'Baştan başla') },
                  )}
                >
                  {t('listing_draft_restart', 'Baştan başla')}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setNoticeClosedVisit(visit)}>{t('okay', 'Tamam')}</Button>
              </div>
            )}
          />
        </PageContainer>
      )}
      <SelectedForm
        key={restored ? 'restored' : 'new'}
        onBack={() => navigate(ROUTES.LISTINGS_PREFILTER_CREATE)}
        initialData={selection}
        draft={restored}
      />
    </div>
  );
};

export default CreateListingPage;
