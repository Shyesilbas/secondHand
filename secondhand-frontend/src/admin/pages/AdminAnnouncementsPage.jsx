import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Mail, Megaphone, Send } from 'lucide-react';
import { adminApi } from '../services/adminApi.js';
import { useAdminMutation } from '../hooks/useAdminQueries.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { getErrorMessage } from '../../common/utils/errorUtils.js';
import { inputNormal } from '../../common/components/forms/inputStyles.js';
import {
  Alert,
  Button,
  Card,
  Modal,
  PageHeader,
} from '../../common/components/ui/index.js';

const BROADCAST_TEMPLATES = [
  {
    id: 'maintenance',
    label: 'Planlı Bakım',
    title: 'Planlı Sistem Bakımı Bilgilendirmesi',
    message:
      'Hizmet kalitemizi artırmak için bu gece 03:00 - 03:30 arasında kısa süreli planlı bakım yapılacaktır. Bakım süresince ödeme ve ilan işlemlerinde geçici kesinti yaşanabilir.',
    actionUrl: '/about',
    reason: 'Planlı bakım bilgilendirme duyurusu',
  },
  {
    id: 'fees',
    label: 'Ücret / Komisyon',
    title: 'Güncel Komisyon ve Hizmet Bedeli Tablosu',
    message:
      'Platform komisyon oranları ve ilan ücretleri güncellendi. Güncel tarifeyi Ücretler sayfasından detaylı olarak inceleyebilirsiniz.',
    actionUrl: '/fees',
    reason: 'Ücret ve komisyon tarifesi bilgilendirmesi',
  },
  {
    id: 'campaign',
    label: 'Kupon / Kampanya',
    title: 'Yeni Platform Kuponları Yayında',
    message:
      'Seçili kategorilerde geçerli yeni indirim kuponları hesabınıza tanımlandı. Kuponlar sayfasından aktif fırsatları hemen görüntüleyebilirsiniz.',
    actionUrl: '/coupons',
    reason: 'Yeni kupon ve kampanya duyurusu',
  },
  {
    id: 'security',
    label: 'Güvenlik Hatırlatması',
    title: 'Hesap Güvenliği ve Oturum Kontrolü',
    message:
      'Hesap güvenliğiniz için şifrenizi kimseyle paylaşmamanızı ve aktif oturumlarınızı Güvenlik sayfasından düzenli olarak kontrol etmenizi öneririz.',
    actionUrl: '/security',
    reason: 'Kullanıcı güvenliği farkındalık duyurusu',
  },
  {
    id: 'agreements',
    label: 'Sözleşme Güncellemesi',
    title: 'Kullanıcı Sözleşmesi ve Politikalar Güncellendi',
    message:
      'Kullanım koşulları ve gizlilik politikalarımızda güncellemeler yapıldı. Güncel metinleri Sözleşmeler sayfasından inceleyebilirsiniz.',
    actionUrl: '/agreements',
    reason: 'Sözleşme ve politika güncelleme duyurusu',
  },
  {
    id: 'custom',
    label: 'Özel Duyuru',
    title: '',
    message: '',
    actionUrl: '',
    reason: '',
  },
];

const ACTION_URL_OPTIONS = [
  { value: '', label: 'Yönlendirme yok' },
  { value: '/fees', label: '/fees — Ücretler ve Komisyonlar' },
  { value: '/coupons', label: '/coupons — Platform Kuponları' },
  { value: '/listings', label: '/listings — İlanlar' },
  { value: '/security', label: '/security — Güvenlik ve Oturumlar' },
  { value: '/agreements', label: '/agreements — Sözleşmeler' },
  { value: '/inbox', label: '/inbox — Gelen Kutusu' },
  { value: '/about', label: '/about — Hakkında' },
  { value: '__custom__', label: 'Özel yol gir...' },
];

const REASON_PRESETS = [
  'Planlı bakım bilgilendirme duyurusu',
  'Yeni kupon ve kampanya duyurusu',
  'Ücret ve komisyon tarifesi bilgilendirmesi',
  'Güvenlik ve politika güncellemesi',
];

const AdminAnnouncementsPage = () => {
  const { t } = useTranslation();
  const { showSuccess, showError } = useNotification();

  const [selectedTemplate, setSelectedTemplate] = useState('maintenance');
  const [title, setTitle] = useState(BROADCAST_TEMPLATES[0].title);
  const [message, setMessage] = useState(BROADCAST_TEMPLATES[0].message);
  const [urlOption, setUrlOption] = useState(BROADCAST_TEMPLATES[0].actionUrl);
  const [customUrl, setCustomUrl] = useState('');
  const [reason, setReason] = useState(BROADCAST_TEMPLATES[0].reason);
  const [confirmCommissionOpen, setConfirmCommissionOpen] = useState(false);
  const [confirmBroadcastOpen, setConfirmBroadcastOpen] = useState(false);
  const [lastCommissionCount, setLastCommissionCount] = useState(null);

  const effectiveActionUrl = urlOption === '__custom__' ? customUrl.trim() : urlOption;

  const applyTemplate = (tpl) => {
    setSelectedTemplate(tpl.id);
    setTitle(tpl.title);
    setMessage(tpl.message);
    setUrlOption(tpl.actionUrl);
    setCustomUrl('');
    setReason(tpl.reason);
  };

  const broadcastMutation = useAdminMutation((body) => adminApi.sendSystemBroadcast(body), {
    onSuccess: () => {
      setConfirmBroadcastOpen(false);
      showSuccess(
        t('admin_broadcast_heading', 'Sistem Geneli Bildirim (Broadcast)'),
        t('admin_broadcast_sent', 'Sistem bildirimi tüm kullanıcılara yayınlandı.'),
      );
      setSelectedTemplate('custom');
      setTitle('');
      setMessage('');
      setUrlOption('');
      setCustomUrl('');
      setReason('');
    },
    onError: (err) => {
      showError(
        t('admin_broadcast_error', 'Sistem bildirimi gönderilemedi.'),
        getErrorMessage(err, t('admin_broadcast_error', 'Sistem bildirimi gönderilemedi.')),
      );
    },
  });

  const commissionMutation = useAdminMutation(() => adminApi.sendCommissionAnnouncement(), {
    onSuccess: (res) => {
      const queued = res?.queued ?? 0;
      setLastCommissionCount(queued);
      setConfirmCommissionOpen(false);
      showSuccess(
        t('admin_commission_heading', 'Komisyon Duyurusu (E-posta)'),
        t('admin_commission_sent', 'Komisyon duyurusu {{count}} kullanıcı için kuyruğa alındı.', {
          count: queued,
        })
      );
    },
    onError: (err) => {
      showError(
        t('admin_commission_error', 'Komisyon duyurusu gönderilemedi.'),
        getErrorMessage(err, t('admin_commission_error', 'Komisyon duyurusu gönderilemedi.')),
      );
    },
  });

  const canSendBroadcast = title.trim().length >= 3 && message.trim().length >= 5 && reason.trim().length >= 3;

  const handleBroadcastSubmit = (e) => {
    e.preventDefault();
    if (!canSendBroadcast) return;
    setConfirmBroadcastOpen(true);
  };

  const sendBroadcast = () => {
    broadcastMutation.mutate({
      title: title.trim(),
      message: message.trim(),
      actionUrl: effectiveActionUrl || null,
      reason: reason.trim(),
    });
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title={t('admin_announcements_title', 'Duyurular ve Sistem Bildirimleri')}
        subtitle={t(
          'admin_announcements_desc',
          'Hazır duyuru şablonları ve yönlendirme seçenekleriyle tüm kullanıcılara tek satırda (zero-fan-out) bildirim yayınlayın veya komisyon e-posta duyurusunu tetikleyin.'
        )}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 lg:col-span-2 space-y-5">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-text-secondary" strokeWidth={1.5} />
            <h2 className="text-lg font-semibold text-text-primary">
              {t('admin_broadcast_heading', 'Sistem Geneli Bildirim (Broadcast)')}
            </h2>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-text-tertiary">
              {t('admin_broadcast_templates_label', 'Hazır Şablon Seçin')}
            </p>
            <div className="flex flex-wrap gap-2">
              {BROADCAST_TEMPLATES.map((tpl) => {
                const active = selectedTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors duration-150 ${
                      active
                        ? 'border-accent-teal bg-background-secondary text-text-primary ring-1 ring-accent-teal'
                        : 'border-border-light bg-background-primary text-text-secondary hover:bg-background-secondary hover:text-text-primary'
                    }`}
                  >
                    {tpl.label}
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleBroadcastSubmit} className="space-y-4">
            <div>
              <label htmlFor="broadcast-title" className="block text-sm font-medium text-text-primary mb-1.5">
                {t('admin_broadcast_title_label', 'Başlık')}
              </label>
              <input
                id="broadcast-title"
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('admin_broadcast_title_placeholder', 'Örn: Planlı bakım duyurusu')}
                className={inputNormal}
                required
              />
            </div>

            <div>
              <label htmlFor="broadcast-message" className="block text-sm font-medium text-text-primary mb-1.5">
                {t('admin_broadcast_message_label', 'Mesaj')}
              </label>
              <textarea
                id="broadcast-message"
                rows={4}
                maxLength={1000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t('admin_broadcast_message_placeholder', 'Kullanıcılara görünecek bildirim metnini yazın...')}
                className={inputNormal}
                required
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="broadcast-url-select" className="block text-sm font-medium text-text-primary">
                {t('admin_broadcast_url_label', 'Yönlendirme Sayfası (Opsiyonel)')}
              </label>
              <select
                id="broadcast-url-select"
                value={urlOption}
                onChange={(e) => setUrlOption(e.target.value)}
                className={inputNormal}
              >
                {ACTION_URL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {urlOption === '__custom__' && (
                <input
                  id="broadcast-url-custom"
                  type="text"
                  maxLength={255}
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="/ozel-sayfa"
                  className={inputNormal}
                />
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="broadcast-reason" className="block text-sm font-medium text-text-primary">
                {t('admin_reason_label', 'İşlem Gerekçesi (Denetim Kaydı İçin Zorunlu)')}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {REASON_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setReason(preset)}
                    className="px-2.5 py-1 rounded text-xs border border-border-light bg-background-secondary text-text-secondary hover:text-text-primary transition-colors duration-150"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                id="broadcast-reason"
                type="text"
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t('admin_broadcast_reason_placeholder', 'Bu bildirimin gönderilme gerekçesi...')}
                className={inputNormal}
                required
              />
            </div>

            <div className="pt-2 flex justify-end">
              <Button
                type="submit"
                variant="primary"
                disabled={!canSendBroadcast || broadcastMutation.isPending}
              >
                <Send className="w-4 h-4" strokeWidth={1.5} />
                <span>
                  {broadcastMutation.isPending
                    ? t('sending', 'Gönderiliyor...')
                    : t('admin_broadcast_submit', 'Tüm Kullanıcılara Yayınla')}
                </span>
              </Button>
            </div>
          </form>
        </Card>

        <Card className="p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-text-secondary" strokeWidth={1.5} />
              <h2 className="text-lg font-semibold text-text-primary">
                {t('admin_commission_heading', 'Komisyon Duyurusu (E-posta)')}
              </h2>
            </div>
            <p className="text-sm text-text-secondary">
              {t(
                'admin_commission_desc',
                'Güncel komisyon ve ücret kurallarını tüm aktif kullanıcılara hazır şablonla e-posta olarak kuyruğa alır. Daha önce gönderilen kullanıcılar otomatik atlanır.'
              )}
            </p>

            {lastCommissionCount !== null && (
              <Alert variant="info">
                {t('admin_commission_last_result', 'Son tetiklemede {{count}} kullanıcı kuyruğa alındı.', {
                  count: lastCommissionCount,
                })}
              </Alert>
            )}
          </div>

          <Button
            variant="secondary"
            onClick={() => setConfirmCommissionOpen(true)}
            disabled={commissionMutation.isPending}
          >
            <Mail className="w-4 h-4" strokeWidth={1.5} />
            <span>{t('admin_commission_trigger', 'Komisyon Duyurusunu Gönder')}</span>
          </Button>
        </Card>
      </div>

      <Modal
        isOpen={confirmBroadcastOpen}
        onClose={broadcastMutation.isPending ? undefined : () => setConfirmBroadcastOpen(false)}
        title={t('admin_broadcast_confirm_title', 'Sistem Bildirimini Onayla')}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">
            {t(
              'admin_broadcast_confirm_body',
              'Bu bildirim tüm kullanıcılara gönderilecek ve geri alınamaz. Devam etmek istiyor musunuz?'
            )}
          </p>
          <div className="rounded-md bg-background-secondary p-3 space-y-1">
            <p className="text-sm font-medium text-text-primary">{title.trim()}</p>
            <p className="text-sm text-text-secondary">{message.trim()}</p>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-light">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setConfirmBroadcastOpen(false)}
              disabled={broadcastMutation.isPending}
            >
              {t('cancel', 'Vazgeç')}
            </Button>
            <Button variant="primary" size="sm" onClick={sendBroadcast} disabled={broadcastMutation.isPending}>
              {broadcastMutation.isPending ? t('sending', 'Gönderiliyor...') : t('admin_broadcast_submit', 'Tüm Kullanıcılara Yayınla')}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={confirmCommissionOpen}
        onClose={commissionMutation.isPending ? undefined : () => setConfirmCommissionOpen(false)}
        title={t('admin_commission_confirm_title', 'Komisyon Duyurusunu Onayla')}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">
            {t(
              'admin_commission_confirm_body',
              'Aktif kullanıcılara tek seferlik komisyon ve ücret tablosu e-postası gönderilecek. Devam etmek istiyor musunuz?'
            )}
          </p>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-light">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setConfirmCommissionOpen(false)}
              disabled={commissionMutation.isPending}
            >
              {t('cancel', 'Vazgeç')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => commissionMutation.mutate()}
              disabled={commissionMutation.isPending}
            >
              {commissionMutation.isPending ? t('sending', 'Gönderiliyor...') : t('confirm', 'Onayla')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AdminAnnouncementsPage;
