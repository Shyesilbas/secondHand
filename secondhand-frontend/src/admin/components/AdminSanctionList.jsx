import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Modal } from '../../common/components/ui/index.js';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { adminApi } from '../services/adminApi.js';
import { useAdminMutation } from '../hooks/useAdminQueries.js';
import { enumLabel } from '../constants/adminLabels.js';
import { SANCTION_DURATIONS, resolveEnd, toLocalIso } from '../constants/sanctionTemplates.js';
import { fmtDateTime } from '../utils/adminFormat.js';
import AdminSection from './AdminSection.jsx';
import AdminStatusDot from './AdminStatusDot.jsx';
import { AdminComplaintLink, AdminOrderLink, AdminSupportLink, AdminUserLink } from './AdminEntityLink.jsx';
import { useAdminAuth } from '../context/AdminAuthContext.jsx';

const label = 'mb-1.5 block text-sm font-semibold text-text-primary';

/** Lifts a running sanction or moves its end; both email the user. */
const SanctionChangeModal = ({ sanction, mode, onClose }) => {
  const { t } = useTranslation();
  const { showSuccess } = useNotification();
  const [reason, setReason] = useState('');
  const [userMessage, setUserMessage] = useState('');
  const [duration, setDuration] = useState('7');
  const [customEnd, setCustomEnd] = useState('');

  const lifting = mode === 'lift';
  const change = useAdminMutation(
    (body) => (lifting ? adminApi.liftSanction(sanction.id, body) : adminApi.changeSanctionEnd(sanction.id, body)),
    {
      onSuccess: () => {
        showSuccess(
          t('admin_saved', 'Kaydedildi'),
          lifting
            ? t('admin_sanction_lifted', 'Kısıtlama kaldırıldı, kullanıcı bilgilendirildi.')
            : t('admin_sanction_end_changed', 'Bitiş güncellendi, kullanıcı bilgilendirildi.'),
        );
        onClose();
      },
    },
  );

  useEffect(() => {
    setReason('');
    setUserMessage('');
    setDuration(sanction?.accountBlock ? 'permanent' : '7');
    setCustomEnd('');
    change.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sanction, mode]);

  if (!sanction) return null;

  const end = lifting ? null : resolveEnd(duration, customEnd);
  const endInvalid =
    !lifting &&
    (end === undefined ||
      (end !== null && (Number.isNaN(end.getTime()) || end.getTime() <= Date.now())) ||
      (!sanction.accountBlock && end === null));
  const invalid = reason.trim().length < 3 || endInvalid;

  const submit = () =>
    change.mutate(
      lifting
        ? { reason: reason.trim(), userMessage: userMessage.trim() || null }
        : { reason: reason.trim(), endsAt: end ? toLocalIso(end) : null },
    );

  return (
    <Modal
      isOpen
      onClose={change.isPending ? () => {} : onClose}
      title={
        lifting ? t('admin_sanction_lift', 'Kısıtlamayı kaldır') : t('admin_sanction_change_end', 'Bitişi değiştir')
      }
      description={sanction.sanctionNo}
      footer={
        <>
          <Button variant="soft" onClick={onClose} disabled={change.isPending}>
            {t('cancel', 'Vazgeç')}
          </Button>
          <Button onClick={submit} disabled={change.isPending || invalid}>
            {change.isPending ? t('saving', 'Kaydediliyor...') : t('admin_save', 'Kaydet')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {!lifting && (
          <div>
            <label htmlFor="sanction-change-duration" className={label}>
              {t('admin_sanction_new_end', 'Yeni bitiş (şimdiden itibaren)')}
            </label>
            <select
              id="sanction-change-duration"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className={inputNormal}
            >
              {sanction.accountBlock && <option value="permanent">{t('admin_sanction_permanent', 'Süresiz')}</option>}
              {SANCTION_DURATIONS.map((d) => (
                <option key={d} value={String(d)}>
                  {t('admin_restrict_days', '{{n}} gün', { n: d })}
                </option>
              ))}
              <option value="custom">{t('admin_restrict_custom', 'Bitiş tarihi seç')}</option>
            </select>
            {duration === 'custom' && (
              <input
                type="datetime-local"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className={`${inputNormal} mt-2`}
                aria-label={t('admin_restrict_end', 'Bitiş')}
              />
            )}
            {endInvalid && (
              <p className="mt-1 text-xs text-status-error-text">
                {t('admin_restrict_end_required', 'Gelecekte bir bitiş tarihi seçin.')}
              </p>
            )}
          </div>
        )}
        <div>
          <label htmlFor="sanction-change-reason" className={label}>
            {t('admin_sanction_change_reason', 'Gerekçe (denetim kaydı)')}
          </label>
          <textarea
            id="sanction-change-reason"
            rows={2}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={inputNormal}
          />
        </div>
        {lifting && (
          <div>
            <label htmlFor="sanction-lift-message" className={label}>
              {t('admin_sanction_lift_message', 'Kullanıcıya not (isteğe bağlı)')}
            </label>
            <textarea
              id="sanction-lift-message"
              rows={2}
              maxLength={1000}
              value={userMessage}
              onChange={(e) => setUserMessage(e.target.value)}
              className={inputNormal}
            />
          </div>
        )}
        {change.error && <Alert message={getErrorMessage(change.error, t('admin_action_failed', 'İşlem başarısız'))} />}
      </div>
    </Modal>
  );
};

/** Second-admin decision on a pending account block; the requester can only withdraw it. */
const SanctionDecisionModal = ({ sanction, mode, onClose }) => {
  const { t } = useTranslation();
  const { showSuccess } = useNotification();
  const [note, setNote] = useState('');
  const approving = mode === 'approve';
  const withdrawing = mode === 'withdraw';
  const decide = useAdminMutation(
    (text) => (approving ? adminApi.approveSanction(sanction.id, text) : adminApi.rejectSanction(sanction.id, text)),
    {
      onSuccess: () => {
        showSuccess(
          t('admin_saved', 'Kaydedildi'),
          approving
            ? t('admin_sanction_approved', 'Hesap kapatıldı, kullanıcıya e-posta gönderildi.')
            : withdrawing
              ? t('admin_sanction_withdrawn', 'Talep geri çekildi.')
              : t('admin_sanction_rejected', 'Talep reddedildi; kullanıcıya bir şey gönderilmedi.'),
        );
        onClose();
      },
    },
  );

  useEffect(() => {
    setNote('');
    decide.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sanction, mode]);

  if (!sanction) return null;
  const title = approving
    ? t('admin_sanction_approve_title', 'Hesap kapatmayı onayla')
    : withdrawing
      ? t('admin_sanction_withdraw_title', 'Talebi geri çek')
      : t('admin_sanction_reject_title', 'Hesap kapatmayı reddet');

  return (
    <Modal
      isOpen
      onClose={decide.isPending ? () => {} : onClose}
      title={title}
      description={sanction.sanctionNo}
      footer={
        <>
          <Button variant="soft" onClick={onClose} disabled={decide.isPending}>
            {t('cancel', 'Vazgeç')}
          </Button>
          <Button
            variant={approving ? 'destructive' : 'primary'}
            onClick={() => decide.mutate(note.trim())}
            disabled={decide.isPending || note.trim().length < 3}
          >
            {decide.isPending ? t('saving', 'Kaydediliyor...') : title}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg bg-background-tertiary px-5 py-4 text-sm">
          <p className="text-text-tertiary">
            {t('admin_sanction_requested_by', 'Talep eden')}:{' '}
            <span className="text-text-primary">{sanction.createdByLabel || '-'}</span>
          </p>
          <p className="mt-1 text-text-tertiary">
            {t('admin_sanction_reason_short', 'Gerekçe')}:{' '}
            <span className="text-text-primary">{enumLabel(t, 'sanctionReason', sanction.reasonCategory)}</span>
          </p>
          {sanction.internalNote && (
            <p className="mt-1 whitespace-pre-line text-text-secondary">{sanction.internalNote}</p>
          )}
          <p className="mt-2 whitespace-pre-line text-text-secondary">
            <span className="text-text-tertiary">{t('admin_sanction_user_message', 'Kullanıcıya')}: </span>
            {sanction.userMessage}
          </p>
        </div>
        {approving && (
          <p className="text-sm text-text-tertiary">
            {t(
              'admin_sanction_block_effects',
              'Ayrıca: yayındaki ilanlar kaldırılır, oturumlar kapatılır, kargolanmamış satışları iptal edilip alıcılara iade edilir.',
            )}
          </p>
        )}
        <div>
          <label htmlFor="sanction-decision-note" className={label}>
            {t('admin_sanction_decision_note', 'Karar notu (yalnızca yöneticiler görür)')}
          </label>
          <textarea
            id="sanction-decision-note"
            rows={3}
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={inputNormal}
          />
        </div>
        {decide.error && <Alert message={getErrorMessage(decide.error, t('admin_action_failed', 'İşlem başarısız'))} />}
      </div>
    </Modal>
  );
};

const statusOf = (s) => (s.effective ? 'ACTIVE' : s.status === 'ACTIVE' ? 'EXPIRED' : s.status);

const scopeText = (t, s) =>
  s.accountBlock
    ? t('admin_sanction_account_closed', 'Hesap kapalı')
    : (s.actions || []).map((a) => enumLabel(t, 'restrictedAction', a)).join(', ');

/**
 * Sanctions as records: scope, period, reason, the message the user got, the internal note,
 * links to the case, and who applied, approved or lifted it. Running sanctions can be lifted or extended
 * here; a pending account block is approved or rejected by a second admin, or withdrawn by its requester.
 */
const AdminSanctionList = ({ sanctions = [], title, showUser = false, emptyText, actions, footer }) => {
  const { t } = useTranslation();
  const { admin } = useAdminAuth();
  const [change, setChange] = useState(null);
  const [decision, setDecision] = useState(null);

  return (
    <AdminSection title={title || t('admin_sanctions', 'Kısıtlamalar')} padding="none" actions={actions}>
      {sanctions.length === 0 ? (
        <p className="px-5 py-4 text-sm text-text-tertiary">
          {emptyText || t('admin_sanctions_empty', 'Kısıtlama kaydı yok.')}
        </p>
      ) : (
        <ul className="divide-y divide-border-light">
          {sanctions.map((s) => (
            <li key={s.id} className="space-y-1.5 px-5 py-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-medium tabular-nums text-text-primary">{s.sanctionNo}</span>
                    <AdminStatusDot group="sanctionStatus" value={statusOf(s)} />
                    {showUser && <AdminUserLink id={s.userId} label={s.userFullName || s.userEmail} />}
                    {showUser && s.userFullName && <span className="text-text-tertiary">{s.userEmail}</span>}
                  </p>
                  <p className="text-text-primary">{scopeText(t, s)}</p>
                  <p className="tabular-nums text-text-tertiary">
                    {fmtDateTime(s.startsAt)} -{' '}
                    {s.endsAt ? fmtDateTime(s.endsAt) : t('admin_sanction_permanent', 'Süresiz')}
                    {' · '}
                    {enumLabel(t, 'sanctionReason', s.reasonCategory)}
                    {' · '}
                    {enumLabel(t, 'sanctionSource', s.source)}
                    {s.createdByLabel && s.source === 'ADMIN' ? `: ${s.createdByLabel}` : ''}
                  </p>
                </div>
                {s.status === 'PENDING_APPROVAL' && (
                  <div className="flex gap-2">
                    {admin?.id === s.createdByAdminId ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setDecision({ sanction: s, mode: 'withdraw' })}
                      >
                        {t('admin_sanction_withdraw', 'Geri çek')}
                      </Button>
                    ) : (
                      <>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setDecision({ sanction: s, mode: 'approve' })}
                        >
                          {t('admin_sanction_approve', 'Onayla')}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setDecision({ sanction: s, mode: 'reject' })}
                        >
                          {t('admin_sanction_reject', 'Reddet')}
                        </Button>
                      </>
                    )}
                  </div>
                )}
                {s.status === 'ACTIVE' && (
                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setChange({ sanction: s, mode: 'end' })}>
                      {t('admin_sanction_change_end', 'Bitişi değiştir')}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setChange({ sanction: s, mode: 'lift' })}>
                      {t('admin_sanction_lift', 'Kısıtlamayı kaldır')}
                    </Button>
                  </div>
                )}
              </div>
              {s.status === 'PENDING_APPROVAL' && (
                <p className="text-status-warning-text">
                  {admin?.id === s.createdByAdminId
                    ? t(
                        'admin_sanction_pending_own',
                        'İkinci bir yöneticinin onayını bekliyor. Onaylanana kadar kullanıcı kısıtlanmaz ve bilgilendirilmez.',
                      )
                    : t(
                        'admin_sanction_pending_other',
                        'Bu hesap kapatma sizin onayınızı bekliyor. Onaylanana kadar kullanıcı kısıtlanmaz.',
                      )}
                </p>
              )}
              {s.policyFollowed === false && (
                <p className="text-text-tertiary">
                  {t(
                    'admin_sanction_policy_deviation',
                    'Politika önerisinden daha hafif uygulandı (seviye {{level}}).',
                    { level: s.policyLevel ?? 0 },
                  )}
                </p>
              )}
              <p className="whitespace-pre-line text-text-secondary">
                <span className="text-text-tertiary">{t('admin_sanction_user_message', 'Kullanıcıya')}: </span>
                {s.userMessage}
              </p>
              {s.internalNote && (
                <p className="whitespace-pre-line text-text-tertiary">
                  {t('admin_sanction_internal', 'İç not')}: {s.internalNote}
                </p>
              )}
              {(s.complaintId || s.supportRequestId || s.orderNumber) && (
                <p className="flex flex-wrap gap-x-4 text-text-tertiary">
                  {s.complaintId && (
                    <AdminComplaintLink id={s.complaintId} label={t('admin_sanction_link_complaint', 'Şikayet')} />
                  )}
                  {s.supportRequestId && (
                    <AdminSupportLink
                      id={s.supportRequestId}
                      label={t('admin_sanction_link_support', 'Yardım talebi')}
                    />
                  )}
                  {s.orderNumber && <AdminOrderLink orderNumber={s.orderNumber} />}
                </p>
              )}
              {s.decidedByLabel && (
                <p className="text-text-tertiary">
                  {t(
                    s.status === 'REJECTED' ? 'admin_sanction_rejected_by' : 'admin_sanction_approved_by',
                    s.status === 'REJECTED'
                      ? '{{date}} tarihinde {{who}} onaylamadı: {{note}}'
                      : '{{date}} tarihinde {{who}} onayladı: {{note}}',
                    {
                      date: fmtDateTime(s.decidedAt),
                      who: s.decidedByLabel,
                      note: s.decisionNote || '-',
                    },
                  )}
                </p>
              )}
              {s.status === 'LIFTED' && (
                <p className="text-text-tertiary">
                  {t('admin_sanction_lifted_by', '{{date}} tarihinde {{who}} kaldırdı: {{reason}}', {
                    date: fmtDateTime(s.liftedAt),
                    who: s.liftedByLabel || '-',
                    reason: s.liftReason || '-',
                  })}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {footer}
      {change && <SanctionChangeModal sanction={change.sanction} mode={change.mode} onClose={() => setChange(null)} />}
      {decision && (
        <SanctionDecisionModal sanction={decision.sanction} mode={decision.mode} onClose={() => setDecision(null)} />
      )}
    </AdminSection>
  );
};

export default AdminSanctionList;
