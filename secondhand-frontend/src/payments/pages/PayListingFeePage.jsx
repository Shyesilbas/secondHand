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
import LoadingIndicator from "../../common/components/ui/LoadingIndicator.jsx";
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
                        eyebrow={t("checkout_marketplace")}
                        title={t("listing_fee_payment")}
                        subtitle={t("complete_a_secure_payment_to_publish_you")}
                        bottomBorder
                        actions={(
                            <div className="flex items-center gap-2 bg-background-primary border border-border p-2.5 rounded self-start md:self-auto">
                                <div className="flex items-center gap-2 px-3 py-1 rounded bg-background-tertiary text-text-primary font-semibold text-xs">
                                    <span className="flex h-5 w-5 items-center justify-center rounded bg-primary text-text-inverse text-xs">1</span>
                                    <span>{t("select", "Seç")}</span>
                                </div>
                                <svg className="w-4 h-4 text-secondary-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>
                                <div className="flex items-center gap-2 px-3 py-1 rounded bg-background-tertiary text-text-secondary font-medium text-xs">
                                    <span className="flex h-5 w-5 items-center justify-center rounded bg-secondary-400 text-white text-xs">2</span>
                                    <span>{t("pay_fee", "İlan ücretini öde")}</span>
                                </div>
                                <svg className="w-4 h-4 text-secondary-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>
                                <div className="flex items-center gap-2 px-3 py-1 rounded bg-background-tertiary text-text-secondary font-medium text-xs">
                                    <span className="flex h-5 w-5 items-center justify-center rounded bg-secondary-400 text-white text-xs">3</span>
                                    <span>{t("published", "Yayında")}</span>
                                </div>
                            </div>
                        )}
                    />
                </div>

                {/* Loading State */}
                {isLoading && (
                    <div className="flex flex-col items-center justify-center py-20 bg-background-primary rounded border border-border">
                        <LoadingIndicator />
                        <p className="mt-4 text-sm font-semibold text-text-secondary animate-pulse">{t("loading_listings")}...</p>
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
                        <div className="rounded border border-border-light bg-background-primary px-8 py-16 text-center shadow-sm">
                            <EmptyState
                                title={t("no_draft_listings")}
                                description={
                                    <div className="space-y-4">
                                        <p className="text-text-tertiary">
                                            {t("no_draft_listings_found_you_can_create_a")}{' '}
                                            <button
                                                onClick={() => navigate(ROUTES.CREATE_LISTING)}
                                                className="font-semibold text-text-primary hover:text-text-primary underline decoration-secondary-300 underline-offset-4"
                                            >
                                                {t("clicking_here")}
                                            </button>.
                                        </p>
                                    </div>
                                }
                            />
                        </div>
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