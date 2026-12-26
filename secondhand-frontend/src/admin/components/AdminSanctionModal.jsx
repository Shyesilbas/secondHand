import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Modal } from '../../common/components/ui/index.js';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { adminApi } from '../services/adminApi.js';
import { useAdminMutation, useSanctionRecommendation } from '../hooks/useAdminQueries.js';
import { enumLabel } from '../constants/adminLabels.js';
import {
  RESTRICTED_ACTIONS,
  SANCTION_DURATIONS,
  SANCTION_MESSAGE_TEMPLATES,
  SANCTION_REASONS,
  resolveEnd,
  toLocalIso,
} from '../constants/sanctionTemplates.js';
import { AdminComplaintLink, AdminOrderLink, AdminSupportLink } from './AdminEntityLink.jsx';
import { HOUR_MS, DAY_MS } from '../../common/constants/time.js';
import { ChoiceTile } from '../../common/components/forms/FormPrimitives.jsx';
import { activeLocale } from '../../common/utils/locale.js';

const label = 'mb-1.5 block text-sm font-semibold text-text-primary';

/** Mirrors SanctionPolicy.followed: at least the suggested actions for at least the suggested days. */
const isLighterThan = (rec, { accountBlock, actions, end }) => {
  if (!rec || accountBlock) return false;
  if (rec.accountBlock) return true;
  if (!rec.actions.every((a) => actions.includes(a))) return true;
  return !end || end.getTime() < Date.now() + rec.durationDays * DAY_MS - HOUR_MS;
};

/** Policy suggestion for the chosen reason, escalated by the user's recent sanctions. */
const PolicyHint = ({ t, query, lighter, onApply }) => {
  if (query.isLoading)
    return (
      <p className="text-sm text-text-tertiary">{t('admin_policy_loading', 'Politika önerisi hesaplanıyor...')}</p>
    );
  if (query.isError || !query.data) return null;
  const rec = query.data;
  const scope = rec.accountBlock
    ? t('admin_sanction_mode_account', 'Hesabı kapat')
    : rec.actions.map((a) => enumLabel(t, 'restrictedAction', a)).join(', ');
  const period = rec.durationDays
    ? t('admin_restrict_days', '{{n}} gün', { n: rec.durationDays })
    : t('admin_sanction_permanent', 'Süresiz');
  return (
    <section className="rounded-lg bg-background-tertiary px-5 py-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold text-text-primary">{t('admin_policy_title', 'Politika önerisi')}</p>
          <p className="mt-0.5 text-text-primary">
            {scope} · <span className="tabular-nums">{period}</span>
            {rec.suspendActiveListings ? ` · ${t('admin_policy_listings', 'ilanlar kaldırılır')}` : ''}
          </p>
          <p className="mt-0.5 text-text-tertiary">
            {rec.priorCount > 0
              ? t('admin_policy_repeat', 'Son {{days}} günde {{n}} kısıtlama ({{nos}}); seviye {{level}}.', {
                  days: rec.windowDays,
                  n: rec.priorCount,
                  nos: rec.priorSanctionNos.join(', '),
                  level: rec.level,
                })
              : t('admin_policy_first', 'Son {{days}} günde kısıtlama yok; ilk ihlal seviyesi.', {
                  days: rec.windowDays,
                })}
          </p>
          {rec.requiresApproval && (
            <p className="mt-0.5 text-text-tertiary">
              {t('admin_policy_approval', 'Hesap kapatma ikinci bir yöneticinin onayıyla yürürlüğe girer.')}
            </p>
          )}
        </div>
        <Button variant="secondary" size="sm" onClick={() => onApply(rec)}>
          {t('admin_policy_apply', 'Öneriyi uygula')}
        </Button>
      </div>
      {lighter && (
        <p className="mt-2 text-status-warning-text">
          {t(
            'admin_policy_lighter',
            'Seçiminiz öneriden hafif. Gerekçenizi iç nota yazın; kayıt politika sapması olarak işaretlenir.',
          )}
        </p>
      )}
    </section>
  );
};

/**
 * Applies a sanction to one user. The message is what the user reads in the banner and the email;
 * the internal note stays with admins. `links` ties the record to the case it came from.
 */
const AdminSanctionModal = ({ open, user, links = {}, defaultAccountBlock = false, onClose, onApplied }) => {
  const { t } = useTranslation();
  const { showSuccess } = useNotification();
  const [mode, setMode] = useState('actions');
  const [actions, setActions] = useState([]);
  const [duration, setDuration] = useState('7');
  const [customEnd, setCustomEnd] = useState('');
  const [reason, setReason] = useState('SPAM');
  const [message, setMessage] = useState('');
  const [messageEdited, setMessageEdited] = useState(false);
  const [note, setNote] = useState('');
  const [suspendListings, setSuspendListings] = useState(false);
  const recommendation = useSanctionRecommendation(user?.id, reason, open);

  const apply = useAdminMutation((body) => adminApi.applySanction(user.id, body), {
    onSuccess: (res) => {
      showSuccess(
        t('admin_saved', 'Kaydedildi'),
        res?.status === 'PENDING_APPROVAL'
          ? t('admin_sanction_requested', '{{no}} ikinci bir yöneticinin onayına gönderildi.', { no: res?.sanctionNo })
          : t('admin_sanction_applied', '{{no}} uygulandı, kullanıcıya e-posta gönderildi.', { no: res?.sanctionNo }),
      );
      onApplied?.(res);
      onClose();
    },
  });

  useEffect(() => {
    if (!open) return;
    setMode(defaultAccountBlock ? 'account' : 'actions');
    setActions([]);
    setDuration(defaultAccountBlock ? 'permanent' : '7');
    setCustomEnd('');
    const initialReason = defaultAccountBlock ? 'FRAUD_RISK' : 'SPAM';
    setReason(initialReason);
    setMessage(SANCTION_MESSAGE_TEMPLATES[initialReason]);
    setMessageEdited(false);
    setNote('');
    setSuspendListings(false);
    apply.reset();
    // apply.reset is stable enough for a reset on open; re-running on its identity would wipe the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultAccountBlock]);

  if (!open || !user) return null;

  const accountBlock = mode === 'account';
  const end = resolveEnd(duration, customEnd);
  const endInvalid =
    end === undefined ||
    (end !== null && (Number.isNaN(end.getTime()) || end.getTime() <= Date.now())) ||
    (!accountBlock && end === null);
  const scopeInvalid = !accountBlock && actions.length === 0;
  const messageInvalid = message.trim().length < 10;
  const noteInvalid = note.trim().length < 3;
  const invalid = endInvalid || scopeInvalid || messageInvalid || noteInvalid;

  const toggleAction = (a) => setActions((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  const changeReason = (value) => {
    setReason(value);
    if (!messageEdited) setMessage(SANCTION_MESSAGE_TEMPLATES[value] ?? '');
  };
  const applyRecommendation = (rec) => {
    setMode(rec.accountBlock ? 'account' : 'actions');
    setActions(rec.accountBlock ? [] : rec.actions);
    setDuration(rec.durationDays ? String(rec.durationDays) : 'permanent');
    setCustomEnd('');
    setSuspendListings(rec.suspendActiveListings);
  };
  const lighter = isLighterThan(recommendation.data, { accountBlock, actions, end });
  const needsApproval = accountBlock && recommendation.data?.requiresApproval !== false;
  const durationOptions = [...new Set([...SANCTION_DURATIONS, recommendation.data?.durationDays].filter(Boolean))].sort(
    (a, b) => a - b,
  );
  const changeMode = (value) => {
    setMode(value);
    if (value === 'account' && duration !== 'permanent') setDuration('permanent');
    if (value === 'actions' && duration === 'permanent') setDuration('7');
  };

  const submit = () =>
    apply.mutate({
      actions: accountBlock ? [] : actions,
      accountBlock,
      endsAt: end ? toLocalIso(end) : null,
      reasonCategory: reason,
      userMessage: message.trim(),
      internalNote: note.trim(),
      complaintId: links.complaintId || null,
      supportRequestId: links.supportRequestId || null,
      orderNumber: links.orderNumber || null,
      suspendActiveListings: !accountBlock && suspendListings,
    });

  const blockedText = accountBlock
    ? t('admin_sanction_preview_account', 'Hesabın tamamı')
    : actions.map((a) => enumLabel(t, 'restrictedAction', a)).join(', ') || '-';
  const endText = end
    ? end.toLocaleString(activeLocale())
    : end === null
      ? t('admin_sanction_permanent', 'Süresiz')
      : '-';
  const hasLinks = links.complaintId || links.supportRequestId || links.orderNumber;

  return (
    <Modal
      isOpen={open}
      onClose={apply.isPending ? () => {} : onClose}
      size="lg"
      title={t('admin_sanction_title', 'Kısıtlama uygula')}
      description={user.email}
      footer={
        <>
          <Button variant="soft" onClick={onClose} disabled={apply.isPending}>
            {t('cancel', 'Vazgeç')}
          </Button>
          <Button
            variant={accountBlock ? 'destructive' : 'primary'}
            onClick={submit}
            disabled={apply.isPending || invalid}
          >
            {apply.isPending
              ? t('saving', 'Kaydediliyor...')
              : accountBlock
                ? needsApproval
                  ? t('admin_sanction_block_request', 'Onaya gönder')
                  : t('admin_sanction_block_submit', 'Hesabı kapat ve bildir')
                : t('admin_sanction_submit', 'Kısıtla ve bildir')}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <label htmlFor="sanction-reason" className={label}>
            {t('admin_sanction_reason', 'Gerekçe kategorisi')}
          </label>
          <select
            id="sanction-reason"
            value={reason}
            onChange={(e) => changeReason(e.target.value)}
            className={inputNormal}
          >
            {SANCTION_REASONS.map((r) => (
              <option key={r} value={r}>
                {enumLabel(t, 'sanctionReason', r)}
              </option>
            ))}
          </select>
        </div>

        <PolicyHint t={t} query={recommendation} lighter={lighter} onApply={applyRecommendation} />

        <fieldset>
          <legend className={label}>{t('admin_sanction_mode', 'Kapsam')}</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[
              [
                'actions',
                t('admin_sanction_mode_actions', 'Belirli işlemleri kısıtla'),
                t('admin_sanction_mode_actions_desc', 'Seçilen işlemler süre sonunda kendiliğinden açılır.'),
              ],
              [
                'account',
                t('admin_sanction_mode_account', 'Hesabı kapat'),
                t('admin_sanction_mode_account_desc', 'Giriş ve tüm işlemler kapanır.'),
              ],
            ].map(([value, title, desc]) => (
              <ChoiceTile
                key={value}
                name="sanction-mode"
                checked={mode === value}
                onSelect={() => changeMode(value)}
                title={title}
                description={desc}
              />
            ))}
          </div>
        </fieldset>

        {!accountBlock && (
          <fieldset>
            <legend className={label}>{t('admin_sanction_actions', 'Kısıtlanacak işlemler')}</legend>
            <div className="grid grid-cols-2 gap-2">
              {RESTRICTED_ACTIONS.map((a) => (
                <label key={a} className="flex items-center gap-2 text-sm text-text-primary">
                  <input
                    type="checkbox"
                    checked={actions.includes(a)}
                    onChange={() => toggleAction(a)}
                    className="h-4 w-4 accent-accent-teal"
                  />
                  {enumLabel(t, 'restrictedAction', a)}
                </label>
              ))}
            </div>
            {scopeInvalid && (
              <p className="mt-1 text-xs text-status-error-text">
                {t('admin_sanction_scope_required', 'En az bir işlem seçin.')}
              </p>
            )}
            <label className="mt-3 flex items-center gap-2 text-sm text-text-secondary">
              <input
                type="checkbox"
                checked={suspendListings}
                onChange={(e) => setSuspendListings(e.target.checked)}
                className="h-4 w-4 accent-accent-teal"
              />
              {t('admin_sanction_suspend_listings', 'Yayındaki ilanlarını da kaldır')}
            </label>
          </fieldset>
        )}

        <div>
          <label htmlFor="sanction-duration" className={label}>
            {t('admin_restrict_duration', 'Süre')}
          </label>
          <select
            id="sanction-duration"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className={inputNormal}
          >
            {accountBlock && <option value="permanent">{t('admin_sanction_permanent', 'Süresiz')}</option>}
            {durationOptions.map((d) => (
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

        <div>
          <label htmlFor="sanction-message" className={label}>
            {t('admin_sanction_message', 'Kullanıcıya gidecek mesaj')}
          </label>
          <textarea
            id="sanction-message"
            rows={3}
            maxLength={1000}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              setMessageEdited(true);
            }}
            className={inputNormal}
          />
          {messageInvalid && (
            <p className="mt-1 text-xs text-status-error-text">
              {t('admin_sanction_message_required', 'Kullanıcıya en az 10 karakterlik bir açıklama yazın.')}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="sanction-note" className={label}>
            {t('admin_sanction_note', 'İç not (yalnızca yöneticiler görür)')}
          </label>
          <textarea
            id="sanction-note"
            rows={2}
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={inputNormal}
            placeholder={t('admin_sanction_note_placeholder', 'Kanıt, bağlam, sonraki adım...')}
          />
        </div>

        {hasLinks && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-tertiary">
            <span>{t('admin_sanction_links', 'Bağlantılı kayıt')}:</span>
            {links.complaintId && (
              <AdminComplaintLink id={links.complaintId} label={t('admin_sanction_link_complaint', 'Şikayet')} />
            )}
            {links.supportRequestId && <AdminSupportLink id={links.supportRequestId} label={links.supportRequestNo} />}
            {links.orderNumber && <AdminOrderLink orderNumber={links.orderNumber} />}
          </div>
        )}

        <section className="rounded-lg bg-background-tertiary px-5 py-4 text-sm">
          <p className="font-bold text-text-primary">{t('admin_sanction_preview', 'Kullanıcının göreceği')}</p>
          <dl className="mt-2 space-y-1">
            <div className="flex gap-2">
              <dt className="w-32 shrink-0 text-text-tertiary">{t('admin_sanction_preview_blocked', 'Kısıtlanan')}</dt>
              <dd className="text-text-primary">{blockedText}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-32 shrink-0 text-text-tertiary">{t('admin_restrict_end', 'Bitiş')}</dt>
              <dd className="tabular-nums text-text-primary">{endText}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-32 shrink-0 text-text-tertiary">{t('admin_sanction_reason_short', 'Gerekçe')}</dt>
              <dd className="text-text-primary">{enumLabel(t, 'sanctionReason', reason)}</dd>
            </div>
          </dl>
          {message.trim() && <p className="mt-2 whitespace-pre-line text-text-secondary">{message.trim()}</p>}
          {accountBlock && needsApproval && (
            <p className="mt-2 text-text-tertiary">
              {t(
                'admin_sanction_block_pending',
                'İkinci bir yönetici onaylayana kadar hiçbir şey değişmez ve kullanıcıya bir şey gönderilmez.',
              )}
            </p>
          )}
          {accountBlock && (
            <p className="mt-2 text-text-tertiary">
              {t(
                'admin_sanction_block_effects',
                'Ayrıca: yayındaki ilanlar kaldırılır, oturumlar kapatılır, kargolanmamış satışları iptal edilip alıcılara iade edilir.',
              )}
            </p>
          )}
        </section>

        {apply.error && (
          <Alert message={getErrorMessage(apply.error, t('admin_sanction_error', 'Kısıtlama uygulanamadı.'))} />
        )}
      </div>
    </Modal>
  );
};

export default AdminSanctionModal;
