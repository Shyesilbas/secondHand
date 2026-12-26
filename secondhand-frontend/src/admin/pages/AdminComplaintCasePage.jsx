import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Gavel } from 'lucide-react';
import { Alert, Button, ErrorState, PageHeader, Skeleton } from '../../common/components/ui/index.js';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { ROUTES } from '../../common/constants/routes.js';
import { adminApi } from '../services/adminApi.js';
import { useAdminComplaintCase, useAdminMutation } from '../hooks/useAdminQueries.js';
import { enumLabel } from '../constants/adminLabels.js';
import { fmtDateTime } from '../utils/adminFormat.js';
import AdminSection, { AdminField, AdminFieldGrid } from '../components/AdminSection.jsx';
import AdminStatusDot from '../components/AdminStatusDot.jsx';
import AdminTaskStrip from '../components/AdminTaskStrip.jsx';
import AdminAuditTrail from '../components/AdminAuditTrail.jsx';
import AdminUserRefCard from '../components/AdminUserRefCard.jsx';
import AdminSanctionList from '../components/AdminSanctionList.jsx';
import AdminSanctionModal from '../components/AdminSanctionModal.jsx';
import { AdminComplaintLink, AdminListingLink, adminLinkClass } from '../components/AdminEntityLink.jsx';

const OPEN_COMPLAINT = ['PENDING', 'INVESTIGATING'];

/**
 * One complaint with everything needed to decide it: both parties' standing, the listing or reported
 * message, evidence, the sanction ladder, the queue task and the admin trail. Decisions taken here close
 * the task and notify both parties like an Aura decision.
 */
const AdminComplaintCasePage = () => {
  const { complaintId } = useParams();
  const { t } = useTranslation();
  const { showSuccess } = useNotification();
  const caseQuery = useAdminComplaintCase(complaintId);
  const [reason, setReason] = useState('');
  const [appealReason, setAppealReason] = useState('');
  const [sanctionTarget, setSanctionTarget] = useState(null);

  const apply = useAdminMutation(
    ({ dismiss }) => adminApi.applyComplaintNextStep(complaintId, { reason: reason.trim(), dismiss }),
    {
      onSuccess: (res, { dismiss }) => {
        setReason('');
        showSuccess(
          t('admin_complaint_decided_title', 'Karar kaydedildi'),
          dismiss
            ? t('admin_complaint_dismissed', 'Şikayet reddedildi, taraflar bilgilendirildi.')
            : t('admin_complaint_step_applied', '{{action}} uygulandı, taraflar bilgilendirildi.', {
                action: enumLabel(t, 'penalty', res?.penaltyAction),
              }),
        );
      },
    },
  );

  const decideAppeal = useAdminMutation(
    ({ decision }) => adminApi.decideAppeal(complaintId, { decision, reason: appealReason.trim() }),
    {
      onSuccess: () => {
        setAppealReason('');
        showSuccess(
          t('admin_appeal_decided_title', 'İtiraz kararı kaydedildi'),
          t('admin_appeal_decided', 'Kullanıcı bilgilendirildi.'),
        );
      },
    },
  );

  if (caseQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (caseQuery.isError) {
    return (
      <ErrorState
        description={getErrorMessage(caseQuery.error, t('admin_complaint_load_error', 'Şikayet yüklenemedi.'))}
        onRetry={() => caseQuery.refetch()}
      />
    );
  }

  const c = caseQuery.data;
  const ladder = c.ladder;
  const open = OPEN_COMPLAINT.includes(c.status);
  const appealPending = c.appeal?.appealStatus === 'PENDING';
  const reasonTooShort = reason.trim().length < 3;
  const appealTooShort = appealReason.trim().length < 3;

  return (
    <div className="space-y-6">
      <PageHeader
        back={
          <Link
            to={ROUTES.ADMIN_MODERATION}
            className="inline-flex items-center gap-1 text-sm text-text-secondary hover:text-text-primary"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            {t('admin_back_to_moderation', 'Şikayet ve itirazlar')}
          </Link>
        }
        title={c.reason || t('admin_complaint_untitled', 'Şikayet')}
        badge={<AdminStatusDot group="complaintStatus" value={c.status} />}
        subtitle={t('admin_complaint_meta', '{{id}} · {{date}} tarihinde bildirildi', {
          id: c.id,
          date: fmtDateTime(c.createdAt),
        })}
      />

      <div className="space-y-2">
        <AdminTaskStrip task={c.complaintTask} label={t('admin_complaint_task', 'Şikayet görevi')} />
        {c.appealTask && <AdminTaskStrip task={c.appealTask} label={t('admin_appeal_task', 'İtiraz görevi')} />}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <AdminSection title={t('admin_complaint_subject', 'Şikayet içeriği')}>
            <div className="space-y-4">
              {c.description ? (
                <p className="whitespace-pre-wrap text-sm text-text-primary">{c.description}</p>
              ) : (
                <p className="text-sm text-text-tertiary">{t('admin_complaint_no_desc', 'Açıklama yazılmamış.')}</p>
              )}
              <AdminFieldGrid>
                {c.listing && (
                  <AdminField label={t('admin_complaint_listing', 'İlan')}>
                    <AdminListingLink id={c.listing.id} listingNo={c.listing.listingNo} title={c.listing.title} />
                    <span className="block text-sm text-text-tertiary">
                      {c.listing.listingNo} · {enumLabel(t, 'listingStatus', c.listing.status)}
                    </span>
                  </AdminField>
                )}
                <AdminField label={t('admin_complaint_review_from', 'İncelemeye açıldı')}>
                  {fmtDateTime(c.eligibleForReviewAt)}
                </AdminField>
                {c.resolvedAt && (
                  <AdminField label={t('admin_complaint_resolved_at', 'Sonuçlandı')}>
                    {fmtDateTime(c.resolvedAt)}
                  </AdminField>
                )}
              </AdminFieldGrid>

              {c.reportedMessage && (
                <div className="border-l-2 border-border pl-4">
                  <p className="text-sm text-text-tertiary">
                    {t('admin_reported_message', 'Bildirilen mesaj')} · {c.reportedMessage.senderEmail || '-'} ·{' '}
                    {fmtDateTime(c.reportedMessage.sentAt)}
                    {c.reportedMessage.removedByModeration
                      ? ` · ${t('admin_message_removed', 'moderasyonla kaldırıldı')}`
                      : ''}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-text-primary">{c.reportedMessage.content}</p>
                </div>
              )}

              {c.evidenceImageUrls?.length > 0 && (
                <div>
                  <p className="mb-2 text-sm text-text-tertiary">{t('admin_evidence', 'Kanıt görselleri')}</p>
                  <div className="flex flex-wrap gap-2">
                    {c.evidenceImageUrls.map((url) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="block h-24 w-32 overflow-hidden rounded bg-secondary-200"
                      >
                        <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </AdminSection>

          {(c.violationCategory || c.penaltyAction || c.aiReviewedAt) && (
            <AdminSection title={t('admin_complaint_outcome', 'Değerlendirme')}>
              <AdminFieldGrid>
                <AdminField label={t('admin_violation', 'İhlal')}>
                  {enumLabel(t, 'violation', c.violationCategory)}
                </AdminField>
                <AdminField label={t('admin_penalty', 'Uygulanan yaptırım')}>
                  <AdminStatusDot group="penalty" value={c.penaltyAction || 'NONE'} />
                </AdminField>
                {c.aiReviewedAt && (
                  <AdminField label={t('admin_ai_review', 'Aura AI incelemesi')}>
                    {fmtDateTime(c.aiReviewedAt)}
                    {c.aiConfidenceScore != null && (
                      <span className="block text-sm tabular-nums text-text-tertiary">
                        {t('admin_ai_confidence', 'Güven: %{{v}}', {
                          v: Math.round(Number(c.aiConfidenceScore) * 100),
                        })}
                      </span>
                    )}
                  </AdminField>
                )}
                {c.badFaithReport && (
                  <AdminField label={t('admin_bad_faith', 'Kötü niyetli bildirim')}>
                    {enumLabel(t, 'penalty', c.complainerPenaltyAction)}
                  </AdminField>
                )}
                {c.adminNotes && <AdminField label={t('admin_decision_note', 'Karar notu')}>{c.adminNotes}</AdminField>}
              </AdminFieldGrid>
            </AdminSection>
          )}

          {c.appeal && (
            <AdminSection
              title={t('admin_appeal_section', 'İtiraz')}
              actions={<AdminStatusDot group="appealStatus" value={c.appeal.appealStatus} />}
            >
              <div className="space-y-4">
                <p className="whitespace-pre-wrap text-sm text-text-primary">{c.appeal.appealReason || '-'}</p>
                <AdminFieldGrid>
                  <AdminField label={t('admin_appeal_submitted', 'Gönderildi')}>
                    {fmtDateTime(c.appeal.appealSubmittedAt)}
                  </AdminField>
                  <AdminField label={t('admin_appeal_ai_fallback', 'Aura AI devri')}>
                    {fmtDateTime(c.appeal.aiFallbackAt)}
                  </AdminField>
                  {c.appeal.appealDecisionNotes && (
                    <AdminField label={t('admin_appeal_decision_note', 'Karar notu')}>
                      {c.appeal.appealDecisionNotes}
                    </AdminField>
                  )}
                </AdminFieldGrid>
                {appealPending && (
                  <div className="space-y-3 border-t border-border-light pt-4">
                    <label htmlFor="appeal-reason" className="block text-sm font-medium text-text-primary">
                      {t('admin_appeal_reason_label', 'Karar gerekçesi')}
                    </label>
                    <textarea
                      id="appeal-reason"
                      rows={3}
                      maxLength={500}
                      value={appealReason}
                      onChange={(e) => setAppealReason(e.target.value)}
                      className={inputNormal}
                      placeholder={t('admin_appeal_reason_ph', 'Kullanıcıya iletilecek gerekçe (en az 3 karakter)')}
                    />
                    {decideAppeal.isError && (
                      <Alert
                        message={getErrorMessage(
                          decideAppeal.error,
                          t('admin_appeal_decision_error', 'İtiraz kararı kaydedilemedi.'),
                        )}
                      />
                    )}
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={decideAppeal.isPending || appealTooShort}
                        onClick={() => decideAppeal.mutate({ decision: 'REJECTED' })}
                      >
                        {t('admin_appeal_reject', 'İtirazı reddet')}
                      </Button>
                      <Button
                        size="sm"
                        disabled={decideAppeal.isPending || appealTooShort}
                        onClick={() => decideAppeal.mutate({ decision: 'APPROVED' })}
                      >
                        {t('admin_appeal_approve', 'İtirazı onayla, yaptırımı kaldır')}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </AdminSection>
          )}

          {open && ladder && (
            <AdminSection title={t('admin_complaint_decide', 'Karar ver')}>
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    [
                      t('admin_ladder_warnings', 'Aktif uyarı'),
                      `${ladder.effectiveWarnings} / ${ladder.warningEscalationThreshold}`,
                    ],
                    [t('admin_ladder_upheld', 'Onaylı şikayet'), ladder.upheldComplaintCount],
                    [
                      t('admin_ladder_temp_bans', 'Önceki geçici kısıtlama'),
                      `${ladder.priorTempBanCount} / ${ladder.tempBansBeforePermBan}`,
                    ],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-sm text-text-tertiary">{label}</p>
                      <p className="mt-1 text-lg font-semibold tabular-nums text-text-primary">{value}</p>
                    </div>
                  ))}
                </div>
                <div>
                  <p className="text-sm text-text-tertiary">
                    {t('admin_ladder_recommended_label', 'Yaptırım basamağına göre sıradaki adım')}
                  </p>
                  <p className="mt-0.5 text-base font-semibold text-text-primary">
                    {enumLabel(t, 'penalty', ladder.recommendedAction)}
                  </p>
                  <p className="mt-0.5 text-sm text-text-secondary">{ladder.recommendationExplanation}</p>
                </div>
                <div>
                  <label htmlFor="complaint-reason" className="mb-1.5 block text-sm font-medium text-text-primary">
                    {t('admin_complaint_reason_label', 'Karar gerekçesi')}
                  </label>
                  <textarea
                    id="complaint-reason"
                    rows={3}
                    maxLength={500}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className={inputNormal}
                    placeholder={t(
                      'admin_complaint_reason_ph',
                      'Taraflara gönderilecek bildirimde ve denetim kaydında yer alır.',
                    )}
                  />
                </div>
                {apply.isError && (
                  <Alert
                    message={getErrorMessage(apply.error, t('admin_complaint_step_error', 'Karar uygulanamadı.'))}
                  />
                )}
                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={apply.isPending || reasonTooShort}
                    onClick={() => apply.mutate({ dismiss: true })}
                  >
                    {t('admin_complaint_dismiss_btn', 'Şikayeti reddet')}
                  </Button>
                  <Button
                    size="sm"
                    disabled={apply.isPending || reasonTooShort}
                    onClick={() => apply.mutate({ dismiss: false })}
                  >
                    <Gavel className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                    {apply.isPending
                      ? t('saving', 'Uygulanıyor...')
                      : t('admin_complaint_apply', 'Uygula: {{action}}', {
                          action: enumLabel(t, 'penalty', ladder.recommendedAction),
                        })}
                  </Button>
                </div>
              </div>
            </AdminSection>
          )}

          {ladder?.recentHistory?.length > 0 && (
            <AdminSection title={t('admin_ladder_history', 'Şikayet edilenin geçmişi')} padding="none">
              <ul className="divide-y divide-border-light">
                {ladder.recentHistory.map((h) => (
                  <li
                    key={h.complaintId}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <AdminComplaintLink id={h.complaintId} label={h.reason || h.complaintId} />
                      <p className="text-text-tertiary">{fmtDateTime(h.createdAt)}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <AdminStatusDot group="complaintStatus" value={h.status} />
                      {h.penaltyAction && h.penaltyAction !== 'NONE' && (
                        <AdminStatusDot group="penalty" value={h.penaltyAction} />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </AdminSection>
          )}

          <AdminSanctionList
            sanctions={c.sanctions}
            showUser
            title={t('admin_complaint_sanctions', 'Bu şikayete bağlı kısıtlamalar')}
            emptyText={t('admin_complaint_no_sanctions', 'Bu şikayetten kısıtlama uygulanmadı.')}
            actions={
              <>
                {c.complainedUser?.id && (
                  <Button variant="secondary" size="sm" onClick={() => setSanctionTarget(c.complainedUser)}>
                    {t('admin_complaint_sanction_reported', 'Şikayet edileni kısıtla')}
                  </Button>
                )}
                {c.complainer?.id && (
                  <Button variant="secondary" size="sm" onClick={() => setSanctionTarget(c.complainer)}>
                    {t('admin_complaint_sanction_reporter', 'Bildireni kısıtla')}
                  </Button>
                )}
              </>
            }
          />
        </div>

        <div className="space-y-6">
          <AdminUserRefCard title={t('admin_complained_user', 'Şikayet edilen')} user={c.complainedUser} />
          <AdminUserRefCard title={t('admin_complainer', 'Bildiren')} user={c.complainer} />
          {c.complainedUser?.id && (
            <AdminSection title={t('admin_related', 'İlgili kayıtlar')}>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link className={adminLinkClass} to={`${ROUTES.ADMIN_MODERATION}?userId=${c.complainedUser.id}`}>
                    {t('admin_related_complaints', 'Bu kullanıcıyla ilgili tüm şikayetler')}
                  </Link>
                </li>
                <li>
                  <Link className={adminLinkClass} to={`${ROUTES.ADMIN_LISTINGS}?sellerId=${c.complainedUser.id}`}>
                    {t('admin_related_listings', 'Kullanıcının ilanları')}
                  </Link>
                </li>
                {c.listing?.id && (
                  <li>
                    <Link className={adminLinkClass} to={`${ROUTES.ADMIN_MODERATION}?listingId=${c.listing.id}`}>
                      {t('admin_related_listing_complaints', 'Bu ilana gelen şikayetler')}
                    </Link>
                  </li>
                )}
              </ul>
            </AdminSection>
          )}
          <AdminAuditTrail entries={c.adminActions} />
        </div>
      </div>

      <AdminSanctionModal
        open={Boolean(sanctionTarget)}
        user={sanctionTarget}
        links={{ complaintId: c.id }}
        onClose={() => setSanctionTarget(null)}
      />
    </div>
  );
};

export default AdminComplaintCasePage;
