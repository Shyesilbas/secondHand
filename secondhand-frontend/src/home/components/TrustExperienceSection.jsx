import { useTranslation } from 'react-i18next';
import HomeSection from './HomeSection.jsx';
import { QrCode, Wallet, MessageSquare, Star, CheckCircle } from 'lucide-react';

const TRUST_FEATURES = [
  {
    id: 'meetup',
    icon: QrCode,
    titleKey: 'trust_feat_meetup_title',
    descKey: 'trust_feat_meetup_desc',
    title: 'Güvenli Buluşma Doğrulaması',
    desc: 'Yüz yüze teslimatları güvenle gerçekleştirin. İşlemler benzersiz işlem QR kodu veya PIN kodu ile anında sistem tarafından doğrulanır.',
  },
  {
    id: 'wallet',
    icon: Wallet,
    titleKey: 'trust_feat_wallet_title',
    descKey: 'trust_feat_wallet_desc',
    title: 'Güvenli Cüzdan Bakiyesi',
    desc: 'Bakiyenizi platform E-Cüzdanında güvende tutun. Güvenli yükleme ve çekimleri yönetin, bütçenizi korumak için otomatik harcama uyarıları ayarlayın.',
  },
  {
    id: 'chat',
    icon: MessageSquare,
    titleKey: 'trust_feat_chat_title',
    descKey: 'trust_feat_chat_desc',
    title: 'Anlık Pazarlık ve Sohbet',
    desc: 'Alıcı ve satıcılarla anında bağlantı kurun. İlanlara doğrudan bağlı anlık mesaj odalarında teklif verin, soru sorun ve teslimatı planlayın.',
  },
  {
    id: 'reviews',
    icon: Star,
    titleKey: 'trust_feat_reviews_title',
    descKey: 'trust_feat_reviews_desc',
    title: 'İtibar ve Değerlendirmeler',
    desc: 'Güvenle alışveriş yapın. Satıcı geçmişini incelemek için tamamlanan işlemlerden şeffaf puanları ve gerçek geri bildirimleri görün.',
  },
  {
    id: 'verified',
    icon: CheckCircle,
    titleKey: 'trust_feat_verified_title',
    descKey: 'trust_feat_verified_desc',
    title: 'Doğrulanmış Profiller',
    desc: 'İlan vermeden önce kullanıcı kimliği doğrulanır. Rozetler teyit edilmiş iletişim kanallarını ve gerçek hesap doğrulama kayıtlarını temsil eder.',
  },
];

const TrustExperienceSection = () => {
  const { t } = useTranslation();

  return (
    <HomeSection
      title={t('real_product_capabilities_ensuring_safe_')}
      description={t('we_prioritize_real_working_technology_ov')}
    >
      <ul className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
        {TRUST_FEATURES.map((feat) => {
          const Icon = feat.icon;
          return (
            <li key={feat.id}>
              <Icon className="h-6 w-6 text-accent-teal" strokeWidth={1.5} aria-hidden />
              <h3 className="mt-3 text-base font-semibold text-text-primary">{t(feat.titleKey, feat.title)}</h3>
              <p className="mt-1.5 text-sm text-text-secondary">{t(feat.descKey, feat.desc)}</p>
            </li>
          );
        })}
      </ul>
    </HomeSection>
  );
};

export default TrustExperienceSection;
