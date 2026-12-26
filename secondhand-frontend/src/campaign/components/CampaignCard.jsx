import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import Badge from '../../common/components/ui/Badge.jsx';
import Button from '../../common/components/ui/Button.jsx';
import { ROUTES } from '../../common/constants/routes.js';
import { formatCurrency, formatDateTime } from '../../common/formatters.js';
import { fitCloudinaryUrl } from '../../common/utils/imageOptimizer.js';
import { PREFILTER_CATEGORY_COPY } from '../../listing/config/prefilterCopy.js';
import { getCampaignScope, getCampaignStatus } from '../campaignPresentation.js';

const MAX_LISTED = 6;

/** Picked listings as linked photos; the rest as "+N more". Unknown ids show as a count. */
const ListingScope = ({ ids, listingsById }) => {
  const { t } = useTranslation();
  const known = ids.map((id) => listingsById.get(id)).filter(Boolean);
  const shown = known.slice(0, MAX_LISTED);
  const rest = ids.length - shown.length;

  return (
    <>
      <p>{t('campaign_scope_listings', { defaultValue: 'Seçili {{count}} ilan', count: ids.length })}</p>
      {shown.length > 0 && (
        <ul className="mt-3 flex flex-wrap items-center gap-2">
          {shown.map((listing) => (
            <li key={listing.id}>
              <Link
                to={ROUTES.LISTING_DETAIL(listing.id)}
                aria-label={listing.title}
                title={listing.title}
                className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-md bg-secondary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                {listing.imageUrl ? (
                  <img
                    src={fitCloudinaryUrl(listing.imageUrl, { width: 120, height: 120 })}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <Package className="h-5 w-5 text-text-tertiary" strokeWidth={1.5} aria-hidden />
                )}
              </Link>
            </li>
          ))}
          {rest > 0 && (
            <li className="text-sm text-text-tertiary">
              {t('campaign_scope_more', { defaultValue: '+{{count}} ilan daha', count: rest })}
            </li>
          )}
        </ul>
      )}
    </>
  );
};

/**
 * One campaign as a boxless row: the discount leads, then name, status, dates, condition and scope.
 */
const CampaignCard = ({ campaign, listingsById, onEdit, onDelete }) => {
  const { t } = useTranslation();
  const status = getCampaignStatus(campaign);
  const scope = getCampaignScope(campaign);
  const discount =
    campaign.discountKind === 'PERCENT' ? `%${Number(campaign.value)}` : formatCurrency(campaign.value, 'TRY');

  let scopeContent;
  if (scope.kind === 'LISTING') {
    scopeContent = <ListingScope ids={campaign.eligibleListingIds} listingsById={listingsById} />;
  } else if (scope.kind === 'TYPE') {
    const labels = campaign.eligibleTypes.map((type) => {
      const key = `category_${String(type).toLowerCase()}`;
      const translated = t(key);
      return translated && translated !== key ? translated : PREFILTER_CATEGORY_COPY[type]?.label || type;
    });
    scopeContent = t('campaign_scope_types', {
      defaultValue: '{{types}} kategorisindeki ilanların',
      types: labels.join(', '),
    });
  } else {
    scopeContent = t('campaign_scope_all', 'Tüm ilanların');
  }

  const dates = `${campaign.startsAt ? formatDateTime(campaign.startsAt) : t('campaign_starts_now', 'Hemen')} – ${campaign.endsAt ? formatDateTime(campaign.endsAt) : t('campaign_no_end', 'Bitiş yok')}`;
  const ended = status.key === 'ENDED';

  return (
    <article className="flex flex-col gap-x-8 gap-y-4 py-6 sm:flex-row sm:items-start">
      <p
        className={`shrink-0 text-2xl font-bold tabular-nums tracking-tight sm:w-44 ${ended ? 'text-text-tertiary' : 'text-text-primary'}`}
      >
        {t('campaign_discount', { defaultValue: '{{value}} indirim', value: discount })}
      </p>

      <div className="min-w-0 flex-1 text-sm text-text-secondary">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h2 className="text-lg font-bold text-text-primary">{campaign.name}</h2>
          <Badge variant={status.variant}>{t(`campaign_status_${status.key.toLowerCase()}`, status.label)}</Badge>
        </div>
        <p className="mb-1 mt-1 tabular-nums text-text-tertiary">{dates}</p>
        {campaign.minQuantity > 1 && (
          <p className="mb-1">
            {t('campaign_condition_min', {
              defaultValue: 'Sepette bu satıcıdan en az {{count}} ürün',
              count: campaign.minQuantity,
            })}
          </p>
        )}
        {scope.kind === 'LISTING' ? scopeContent : <p>{scopeContent}</p>}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button variant="soft" onClick={() => onEdit(campaign)}>
          {t('campaign_edit', 'Düzenle')}
        </Button>
        <Button variant="danger" onClick={() => onDelete(campaign)}>
          {t('campaign_delete', 'Sil')}
        </Button>
      </div>
    </article>
  );
};

export default CampaignCard;
