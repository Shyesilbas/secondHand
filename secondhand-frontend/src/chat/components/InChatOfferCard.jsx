import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { offerService } from '../../offer/services/offerService.js';
import { Tag as FiTag, CheckCircle2 as FiCheckCircle, XCircle as FiXCircle, Clock as FiClock, ShoppingBag as FiShoppingBag, ArrowRight as FiArrowRight } from 'lucide-react';
import { useRestrictionFlags } from '../../complaint/hooks/useComplaints.js';
import { formatCurrency } from '../../common/formatters.js';
import { buttonClasses } from '../../common/components/ui/Button.jsx';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';
import { ROUTES } from '../../common/constants/routes.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useNotification } from '../../notification/NotificationContext.jsx';

export const InChatOfferCard = ({ message, currentUserId }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { canCheckout } = useRestrictionFlags();
    const { showError } = useNotification();
    const showFailure = (error) => showError(null, getErrorMessage(error, t('offer_msg_update_failed', 'Teklif güncellenemedi. Lütfen tekrar deneyin.')));

    const isSender = String(message.senderId) === String(currentUserId);
    const offerId = message.offerId;
    const status = message.offerStatus || 'PENDING';
    const price = message.offerPrice;
    const title = message.listingTitle;

    // Mutations for accept / reject directly in chat
    const acceptMutation = useMutation({
        mutationFn: (id) => offerService.acceptOffer(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chat.messages(currentUserId, message.chatRoomId) });
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.offers.all });
        },
        onError: showFailure
    });

    const rejectMutation = useMutation({
        mutationFn: (id) => offerService.rejectOffer(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chat.messages(currentUserId, message.chatRoomId) });
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.offers.all });
        },
        onError: showFailure
    });

    const getStatusConfig = () => {
        switch (status) {
            case 'ACCEPTED':
                return {
                    bg: 'bg-background-tertiary border-border',
                    badge: 'bg-primary-hover text-text-inverse',
                    icon: <FiCheckCircle className="w-4 h-4 text-text-primary" strokeWidth={1.5} />,
                    label: t("status_accepted")
                };
            case 'REJECTED':
                return {
                    bg: 'bg-background-secondary border-border',
                    badge: 'bg-status-error text-white',
                    icon: <FiXCircle className="w-4 h-4 text-status-error-text" strokeWidth={1.5} />,
                    label: t("status_rejected")
                };
            case 'EXPIRED':
                return {
                    bg: 'bg-background-secondary border-border',
                    badge: 'bg-secondary-500 text-white',
                    icon: <FiClock className="w-4 h-4 text-text-tertiary" strokeWidth={1.5} />,
                    label: t("status_expired")
                };
            default:
                return {
                    bg: 'bg-background-tertiary border-border',
                    badge: 'bg-primary text-text-inverse',
                    icon: <FiTag className="w-4 h-4 text-text-primary" strokeWidth={1.5} />,
                    label: t("status_pending")
                };
        }
    };

    const statusConfig = getStatusConfig();

    return (
        <div className={`my-2 p-4 rounded border shadow-sm max-w-sm w-full transition duration-150 ${statusConfig.bg}`}>
            {/* Header / Badge */}
            <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b border-border-light">
                <div className="flex items-center gap-2">
                    {statusConfig.icon}
                    <span className="text-xs font-semibold text-text-secondary">
                        {t("in_chat_offer_label")}
                    </span>
                </div>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-sm ${statusConfig.badge}`}>
                    {statusConfig.label}
                </span>
            </div>

            {/* Content Details */}
            <div className="space-y-1.5 mb-3">
                {title && (
                    <p className="text-sm font-medium text-text-tertiary truncate">
                        {title}
                    </p>
                )}
                <div className="flex items-baseline justify-between">
                    <span className="text-sm text-text-secondary font-medium">
                        {t("offered_price")}:
                    </span>
                    <span className="text-lg font-semibold text-text-primary tracking-tight">
                        {formatCurrency(price, message.currency || 'TRY')}
                    </span>
                </div>
            </div>

            {/* Interactive Action Buttons */}
            {status === 'PENDING' && !isSender && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                        onClick={() => offerId && acceptMutation.mutate(offerId)}
                        disabled={acceptMutation.isPending || !offerId}
                        className={buttonClasses('primary', 'sm')}
                    >
                        <FiCheckCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                        {acceptMutation.isPending ? t("processing") : t("accept")}
                    </button>

                    <button
                        onClick={() => offerId && rejectMutation.mutate(offerId)}
                        disabled={rejectMutation.isPending || !offerId}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded bg-status-error px-3 text-sm font-medium text-white transition hover:bg-status-error disabled:opacity-50"
                    >
                        <FiXCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                        {rejectMutation.isPending ? t("processing") : t("reject")}
                    </button>
                </div>
            )}

            {status === 'ACCEPTED' && (
                <div className="pt-1">
                    <button
                        onClick={() => navigate(`${ROUTES.CHECKOUT}?offerId=${offerId}`)}
                        disabled={!canCheckout}
                        className={`${buttonClasses('primary', 'sm')} w-full`}
                    >
                        <FiShoppingBag className="w-4 h-4" strokeWidth={1.5} />
                        <span>{t("proceed_to_checkout")}</span>
                        <FiArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                </div>
            )}
        </div>
    );
};
