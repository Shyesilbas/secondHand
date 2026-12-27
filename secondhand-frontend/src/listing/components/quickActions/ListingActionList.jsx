import { useTranslation } from 'react-i18next';
import {
  CheckCircle,
  ChevronRight,
  Copy,
  CreditCard,
  Megaphone,
  Pencil,
  Power,
  PowerOff,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { RowButton } from '../../../common/components/ui/index.js';
import { formatDate } from '../../../common/formatters.js';
import { LISTING_STATUS } from '../../types/index.js';

const ActionRow = ({ icon: Icon, title, description, onClick, danger = false }) => (
  <li>
    <RowButton onClick={onClick}>
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${danger ? 'bg-status-error-bg text-status-error-text' : 'bg-background-tertiary text-text-secondary group-hover:bg-secondary-200'}`}
      >
        <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-base font-semibold ${danger ? 'text-status-error-text' : 'text-text-primary'}`}>
          {title}
        </span>
        {description && <span className="block text-sm text-text-tertiary">{description}</span>}
      </span>
      {!danger && <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" strokeWidth={1.5} aria-hidden />}
    </RowButton>
  </li>
);

const ActionGroup = ({ title, children }) => (
  <section className="space-y-1">
    <h3 className="text-base font-bold tracking-tight text-text-primary">{title}</h3>
    <ul className="-mx-3">{children}</ul>
  </section>
);

/** Grouped actions; the irreversible ones sit last and keep their confirmation step. */
const ListingActionList = ({ status, actions, listingInShowcase, activeShowcase, onOpenShowcase }) => {
  const { t } = useTranslation();
  const isSold = status === LISTING_STATUS.SOLD;
  const isActive = status === LISTING_STATUS.ACTIVE;
  return (
    <div className="space-y-6">
      {!isSold && (
        <ActionGroup title={t('promote', 'Öne Çıkar')}>
          {!listingInShowcase ? (
            isActive && (
              <ActionRow
                icon={Sparkles}
                title={t('add_to_showcase', 'Vitrine Ekle')}
                description={t('showcase_desc', 'Anasayfa vitrininde göster')}
                onClick={onOpenShowcase}
              />
            )
          ) : (
            <ActionRow
              icon={Sparkles}
              title={t('extend_showcase_title', 'Vitrin Süresini Uzat')}
              description={
                activeShowcase?.endDate
                  ? `${t('expires', 'Bitiş')}: ${formatDate(activeShowcase.endDate)}`
                  : t('showcase_duration', 'Vitrin Süresi')
              }
              onClick={onOpenShowcase}
            />
          )}
          <ActionRow
            icon={Megaphone}
            title={t('create_campaign', 'Kampanya Oluştur')}
            description={t('campaign_desc', 'Süreli indirim tanımla')}
            onClick={actions.handleOpenCampaign}
          />
        </ActionGroup>
      )}

      <ActionGroup title={t('listing', 'İlan')}>
        {!isSold && (
          <ActionRow
            icon={Pencil}
            title={t('edit_full', 'Tüm alanları düzenle')}
            description={t('edit_full_desc', 'Fotoğraf, açıklama ve özellikler')}
            onClick={actions.handleEdit}
          />
        )}
        {status === LISTING_STATUS.DRAFT && !actions.requiresListingFee && (
          <ActionRow
            icon={CreditCard}
            title={t('publish_now', 'Şimdi yayınla')}
            description={t('publish_free_desc', 'Bu ilan türünde ilan ücreti yok; satışta komisyon kesilir')}
            onClick={actions.handlePublish}
          />
        )}
        {status === LISTING_STATUS.DRAFT && actions.requiresListingFee && (
          <ActionRow
            icon={CreditCard}
            title={t('pay_fee', 'İlan ücretini öde')}
            description={t('pay_fee_desc', 'Ödeme sonrası ilan yayına alınır')}
            onClick={actions.handlePayListingFee}
          />
        )}
        {isActive && (
          <ActionRow
            icon={PowerOff}
            title={t('deactivate', 'Pasife Al')}
            description={t('deactivate_desc', 'İlan aramalarda görünmez, sonra tekrar yayına alabilirsin')}
            onClick={actions.handleDeactivate}
          />
        )}
        {status === LISTING_STATUS.INACTIVE && (
          <ActionRow
            icon={Power}
            title={t('reactivate', 'Yeniden Etkinleştir')}
            description={t('reactivate_desc', 'İlan tekrar aramalarda görünür')}
            onClick={actions.handleReactivate}
          />
        )}
        {isSold && (
          <ActionRow
            icon={Copy}
            title={t('relist', 'Tekrar yayınla')}
            description={t('relist_desc', 'Bu ilanın bir kopyasını oluşturur')}
            onClick={actions.handleRelist}
          />
        )}
      </ActionGroup>

      <ActionGroup title={t('irreversible_actions', 'Geri alınamaz')}>
        {!isSold && (
          <ActionRow
            icon={CheckCircle}
            title={t('mark_as_sold', 'Satıldı Olarak İşaretle')}
            description={t('mark_as_sold_desc', 'İlan satıştan kalkar')}
            onClick={actions.handleMarkAsSold}
            danger
          />
        )}
        <ActionRow
          icon={Trash2}
          title={t('delete_listing', 'İlanı Sil')}
          description={t('delete_listing_desc', 'İlan kalıcı olarak kaldırılır')}
          onClick={actions.handleDelete}
          danger
        />
      </ActionGroup>
    </div>
  );
};

export default ListingActionList;
