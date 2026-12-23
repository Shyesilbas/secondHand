import { useTranslation } from "react-i18next";
import HomeSection from './HomeSection.jsx';
import { QrCode, Wallet, MessageSquare, Star, CheckCircle } from 'lucide-react';

const TRUST_FEATURES = [
  {
    id: 'meetup',
    icon: QrCode,
    titleKey: 'trust_feat_meetup_title',
    descKey: 'trust_feat_meetup_desc',
    badgeKey: 'trust_feat_meetup_badge',
    title: 'Güvenli Buluşma Doğrulaması',
    desc: 'Yüz yüze teslimatları güvenle gerçekleştirin. İşlemler benzersiz işlem QR kodu veya PIN kodu ile anında sistem tarafından doğrulanır.',
    badge: 'Anlık Doğrulama'
  },
  {
    id: 'wallet',
    icon: Wallet,
    titleKey: 'trust_feat_wallet_title',
    descKey: 'trust_feat_wallet_desc',
    badgeKey: 'trust_feat_wallet_badge',
    title: 'Güvenli Cüzdan Bakiyesi',
    desc: 'Bakiyenizi platform E-Cüzdanında güvende tutun. Güvenli yükleme ve çekimleri yönetin, bütçenizi korumak için otomatik harcama uyarıları ayarlayın.',
    badge: 'E-Cüzdan Sistemi'
  },
  {
    id: 'chat',
    icon: MessageSquare,
    titleKey: 'trust_feat_chat_title',
    descKey: 'trust_feat_chat_desc',
    badgeKey: 'trust_feat_chat_badge',
    title: 'Anlık Pazarlık ve Sohbet',
    desc: 'Alıcı ve satıcılarla anında bağlantı kurun. İlanlara doğrudan bağlı anlık mesaj odalarında teklif verin, soru sorun ve teslimatı planlayın.',
    badge: 'Doğrudan Mesajlaşma'
  },
  {
    id: 'reviews',
    icon: Star,
    titleKey: 'trust_feat_reviews_title',
    descKey: 'trust_feat_reviews_desc',
    badgeKey: 'trust_feat_reviews_badge',
    title: 'İtibar ve Değerlendirmeler',
    desc: 'Güvenle alışveriş yapın. Satıcı geçmişini incelemek için tamamlanan işlemlerden şeffaf puanları ve gerçek geri bildirimleri görün.',
    badge: 'Çift Taraflı Değerlendirme'
  },
  {
    id: 'verified',
    icon: CheckCircle,
    titleKey: 'trust_feat_verified_title',
    descKey: 'trust_feat_verified_desc',
    badgeKey: 'trust_feat_verified_badge',
    title: 'Doğrulanmış Profiller',
    desc: 'İlan vermeden önce kullanıcı kimliği doğrulanır. Rozetler teyit edilmiş iletişim kanallarını ve gerçek hesap doğrulama kayıtlarını temsil eder.',
    badge: 'Hesap Doğrulama'
  }
];

const TrustExperienceSection = () => {
  const { t } = useTranslation();

  // Static feature descriptions: white cards at rest, no hover state because they are not links.
  return (
    <HomeSection
      title={t("real_product_capabilities_ensuring_safe_")}
      description={t("we_prioritize_real_working_technology_ov")}
    >
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
        {TRUST_FEATURES.map((feat) => {
          const Icon = feat.icon;
          return (
            <li key={feat.id} className="flex flex-col rounded border border-border-light bg-background-primary p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-background-secondary text-text-secondary">
                  <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                </span>
                <span className="rounded-sm bg-background-secondary px-2 py-0.5 text-xs font-medium text-text-secondary">
                  {t(feat.badgeKey, feat.badge)}
                </span>
              </div>
              <h3 className="mt-4 text-base font-semibold text-text-primary">{t(feat.titleKey, feat.title)}</h3>
              <p className="mt-2 text-sm text-text-secondary">{t(feat.descKey, feat.desc)}</p>
            </li>
          );
        })}
      </ul>
    </HomeSection>
  );
};

export default TrustExperienceSection;
