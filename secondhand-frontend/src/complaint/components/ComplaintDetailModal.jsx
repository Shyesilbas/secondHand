import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Modal } from '../../common/components/ui/index.js';
import { ROUTES } from '../../common/constants/routes.js';
import { formatDate, formatDateTime } from '../../common/formatters.js';
import {
  APPEAL_STATUS_LABELS,
  COMPLAINT_REASON_LABELS,
  COMPLAINT_STATUS_LABELS,
  PENALTY_LABELS,
  VIOLATION_LABELS,
  labelOf,
} from '../complaintConstants.js';

const SectionTitle = ({ children }) => (
  <h3 className="mb-2 text-base font-bold tracking-tight text-text-primary">{children}</h3>
);

/**
 * Full view of one complaint: the reported chat message or listing it is about, the description,
 * evidence images and the Aura decision. The reported message text comes from the backend and is
 * null once the message has been deleted.
 */
const ComplaintDetailModal = ({ complaint, side = 'filed', isOpen, onClose }) => {
  const { t } = useTranslation();
  if (!complaint) return null;

  const hasMessage = Boolean(complaint.reportedMessageId);
  const hasListing = Boolean(complaint.listingId);
  const targetTitle = hasMessage
    ? t('complaint_target_message', 'Mesaj')
    : hasListing
      ? t('complaint_target_listing', 'İlan')
      : t('complaint_target_user', 'Kullanıcı');
  const decided = complaint.status === 'RESOLVED' || complaint.status === 'DISMISSED';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={targetTitle} size="md">
      <div className="space-y-6 text-sm">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-text-secondary">
          <span className="inline-flex items-center rounded-full bg-background-tertiary px-3 py-1 font-semibold">
            {labelOf(COMPLAINT_REASON_LABELS, complaint.reason, t)}
          </span>
          <span>{labelOf(COMPLAINT_STATUS_LABELS, complaint.status, t)}</span>
          <span className="tabular-nums text-text-tertiary">{formatDate(complaint.createdAt) || '-'}</span>
        </div>

        {hasMessage && (
          <section>
            <SectionTitle>{t('complaint_reported_message', 'Şikayet edilen mesaj')}</SectionTitle>
            {complaint.reportedMessageContent ? (
              <blockquote className="whitespace-pre-wrap break-words rounded-lg bg-background-tertiary px-5 py-4 text-base text-text-primary">
                {complaint.reportedMessageContent}
              </blockquote>
            ) : (
              <p className="text-text-tertiary">
                {t('complaint_message_unavailable', 'Bu mesaj silindiği için artık görüntülenemiyor.')}
              </p>
            )}
          </section>
        )}

        {hasListing && (
          <section>
            <SectionTitle>{t('complaint_reported_listing', 'Şikayet edilen ilan')}</SectionTitle>
            {complaint.listingTitle ? (
              <Link
                to={ROUTES.LISTING_DETAIL(complaint.listingId)}
                onClick={onClose}
                className="text-base font-semibold text-text-link hover:text-text-linkHover"
              >
                {complaint.listingTitle}
              </Link>
            ) : (
              <p className="text-text-tertiary">{t('complaint_listing_unavailable', 'Bu ilan artık mevcut değil.')}</p>
            )}
          </section>
        )}

        {side === 'filed' && complaint.description && (
          <section>
            <SectionTitle>{t('description', 'Açıklama')}</SectionTitle>
            <p className="whitespace-pre-wrap break-words text-base leading-relaxed text-text-primary">
              {complaint.description}
            </p>
          </section>
        )}

        {complaint.evidenceImageUrls.length > 0 && (
          <section>
            <SectionTitle>{t('complaint_evidence_images_short', 'Kanıt görselleri')}</SectionTitle>
            <div className="grid grid-cols-3 gap-2">
              {complaint.evidenceImageUrls.map((url) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block overflow-hidden rounded-md"
                >
                  <img src={url} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                </a>
              ))}
            </div>
          </section>
        )}

        {side === 'received' && complaint.appealStatus !== 'NONE' && (
          <section>
            <SectionTitle>{t('appeal', 'İtiraz')}</SectionTitle>
            <p className="font-medium text-text-primary">{labelOf(APPEAL_STATUS_LABELS, complaint.appealStatus, t)}</p>
            {complaint.appealDecisionNotes && (
              <p className="mt-2 leading-relaxed text-text-secondary">{complaint.appealDecisionNotes}</p>
            )}
          </section>
        )}

        {decided && (
          <section>
            <SectionTitle>{t('aura_review', 'Aura incelemesi')}</SectionTitle>
            <div className="grid grid-cols-1 gap-2">
              {complaint.violationCategory && (
                <p>
                  <span className="text-text-tertiary">{t('violation', 'İhlal')}: </span>
                  {labelOf(VIOLATION_LABELS, complaint.violationCategory, t)}
                </p>
              )}
              {complaint.penaltyAction && complaint.penaltyAction !== 'NONE' && (
                <p>
                  <span className="text-text-tertiary">{t('penalty', 'Yaptırım')}: </span>
                  {labelOf(PENALTY_LABELS, complaint.penaltyAction, t)}
                </p>
              )}
              {complaint.resolvedAt && (
                <p>
                  <span className="text-text-tertiary">{t('resolved')}: </span>
                  <span className="tabular-nums">{formatDate(complaint.resolvedAt)}</span>
                </p>
              )}
              {complaint.adminNotes && <p className="leading-relaxed text-text-secondary">{complaint.adminNotes}</p>}
            </div>
          </section>
        )}

        {complaint.eligibleForReviewAt && complaint.status === 'PENDING' && (
          <p className="text-sm tabular-nums text-text-tertiary">
            {t('review_starts', 'İnceleme başlangıcı')}: {formatDateTime(complaint.eligibleForReviewAt)}
          </p>
        )}
      </div>
    </Modal>
  );
};

export default ComplaintDetailModal;
