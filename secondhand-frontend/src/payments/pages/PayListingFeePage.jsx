import PageContainer from '@/common/components/layout/PageContainer';
import { useTranslation } from "react-i18next";
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDraftListings, usePayListingFee } from '../hooks/useListingPaymentFlow.js';
import { useEnums } from '../../common/hooks/useEnums.js';
import { usePaymentMethods } from '../hooks/useFinancialAccountManager.js';
import { useEmails } from '../hooks/useEmails.js';
import { useListingFeeQuoteQuery } from '../hooks/queries.js';
import BackButton from '../../common/components/ui/BackButton.jsx';
import PageHeader from '../../common/components/ui/PageHeader.jsx';
import ErrorMessage from '../../common/components/ui/ErrorMessage.jsx';
import EmptyState from '../../common/components/ui/EmptyState.jsx';
import DraftListingsList from '../components/DraftListingsList.jsx';
import PaymentPanel from '../components/PaymentPanel.jsx';
import PaymentVerificationModal from '../components/PaymentVerificationModal.jsx';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import { useEWallet } from '../../ewallet/hooks/useEWallet.js';
import { ROUTES } from '../../common/constants/routes.js';
import { PAYMENT_TYPES } from '../paymentSchema.js';

const PayListingFeePage = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const {
        draftListings,
        isLoading: isListingsLoading,
        error: listingsError,
        refetch: refetchListings
    } = useDraftListings();

    const { enums, isLoading: isConfigLoading } = useEnums();
    const {
        paymentMethods,
        isLoading: isPaymentMethodsLoading,
        refetch: refetchPaymentMethods
    } = usePaymentMethods();

    const feeConfig = enums?.listingFeeConfig;
    const { data: feeQuote } = useListingFeeQuoteQuery();
    const { emails, fetchEmails, clearEmails } = useEmails();
    const { eWallet } = useEWallet();

    const {
        selectedListing,
        setSelectedListing,
        isProcessingPayment,
        verificationCode,
        setVerificationCode,
        codeExpiryTime,
        isResendingCode,
        handlePayment,
        startVerification,
        verifyAndPay,
        resendVerificationCode,
        showConfirmModal,
        setShowConfirmModal,
        acceptedAgreements,
        agreementsAccepted,
        onAgreementToggle,
        onRequiredAgreementsChange
    } = usePayListingFee({
        selectedListing: null,
        feeConfig,
        onSuccess: refetchListings
    });

    const isLoading = isListingsLoading || isConfigLoading;
    const error = listingsError;

    // Pre-select listing from URL parameter if provided
    useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const targetListingId = urlParams.get('listingId');
        if (targetListingId && draftListings?.length > 0 && !selectedListing) {
            const found = draftListings.find(l => l.id === targetListingId);
            if (found) {
                setSelectedListing(found);
            }
        }
    }, [draftListings, selectedListing, setSelectedListing]);

    useEffect(() => {
        if (showConfirmModal) {
            refetchPaymentMethods();
        }
    }, [showConfirmModal, refetchPaymentMethods]);

    return (
        <div className="pb-16">

            <PageContainer className="py-8">
                {/* Header Navigation & Banner */}
                <div className="mb-5">
                    <PageHeader
                        back={<BackButton onClick={() => navigate(-1)} />}
                        title={t("listing_fee_payment")}
                        subtitle={t("complete_a_secure_payment_to_publish_you")}
                    />
                </div>

                {/* Loading State */}
                {isLoading && (
                    <div className="space-y-3" aria-busy="true" aria-label={t("loading_listings")}>
                        {['a', 'b', 'c'].map(key => <Skeleton key={key} className="h-24 w-full" />)}
                    </div>
                )}

                {/* Error State */}
                {!isLoading && error && (
                    <div>
                        <ErrorMessage message={error} />
                    </div>
                )}

                {/* Main Content / Empty State */}
                {!isLoading && (
                    draftListings.length === 0 && !selectedListing ? (
                        <EmptyState
                            title={t("no_draft_listings")}
                            description={t('no_draft_listings_hint', 'Ücreti ödenmemiş taslak ilanın yok. Yeni bir ilan oluşturduğunda burada görünür.')}
                            primaryAction={{ label: t('create_listing', 'İlan ver'), onClick: () => navigate(ROUTES.CREATE_LISTING) }}
                        />
                    ) : (
                        <div>
                            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
                                {/* Left Column: Draft Listings Selector */}
                                <DraftListingsList
                                    listings={draftListings}
                                    selectedListing={selectedListing}
                                    onSelectListing={setSelectedListing}
                                    onListingChanged={refetchListings}
                                />

                                {/* Right Column: Checkout Panel */}
                                <PaymentPanel
                                    selectedListing={selectedListing}
                                    feeConfig={feeConfig}
                                    feeQuote={feeQuote}
                                    paymentType={PAYMENT_TYPES.EWALLET}
                                    isProcessingPayment={isProcessingPayment}
                                    onPayment={async () => {
                                        handlePayment();
                                    }}
                                    eWallet={eWallet}
                                    agreementsAccepted={agreementsAccepted}
                                    acceptedAgreementIds={acceptedAgreements}
                                    onAgreementToggle={onAgreementToggle}
                                    onRequiredAgreementsChange={onRequiredAgreementsChange}
                                />
                            </div>
                        </div>
                    )
                )}

                {/* Verification & 3DS Modal */}
                {showConfirmModal && (
                    <PaymentVerificationModal
                        isOpen={showConfirmModal}
                        selectedListing={selectedListing}
                        feeConfig={feeConfig}
                        feeQuote={feeQuote}
                        paymentType={PAYMENT_TYPES.EWALLET}
                        paymentMethods={paymentMethods}
                        isLoadingPaymentMethods={isPaymentMethodsLoading}
                        eWallet={eWallet}
                        onStartVerification={startVerification}
                        onVerifyAndPay={verifyAndPay}
                        onCancel={() => setShowConfirmModal(false)}
                        onNavigateToPaymentMethods={() => {
                            setShowConfirmModal(false);
                            navigate(ROUTES.PAYMENTS);
                        }}
                        isProcessing={isProcessingPayment}
                        verificationCode={verificationCode}
                        onChangeVerificationCode={setVerificationCode}
                        codeExpiryTime={codeExpiryTime}
                        onResendCode={resendVerificationCode}
                        isResendingCode={isResendingCode}
                        emails={emails}
                        onFetchEmails={fetchEmails}
                        onClearEmails={clearEmails}
                    />
                )}
            </PageContainer>
        </div>
    );
};

export default PayListingFeePage;