import { useTranslation } from 'react-i18next';
import { useEnums } from '../../../common/hooks/useEnums.js';
import { getListingConfig } from '../../config/listingConfig.js';
import { toDisplayText } from '../../utils/listingDisplayFormat.js';
import ListingAttributeDetails from '../attributes/ListingAttributeDetails.jsx';
import { detailLabel } from '../../config/listingFormCopy.js';
import { DETAIL_LIST } from './detailGrid.js';

const getValueByPath = (obj, path) => {
  if (!obj || !path) return undefined;
  if (typeof path !== 'string') return undefined;

  return path.split('.').reduce((acc, key) => {
    if (acc == null) return undefined;
    return acc[key];
  }, obj);
};

const DetailRow = ({ label, value }) => (
  <div className="grid grid-cols-5 gap-4 py-3 text-sm">
    <dt className="col-span-2 text-text-tertiary">{detailLabel(label)}</dt>
    <dd className="col-span-3 min-w-0 break-words font-semibold tabular-nums text-text-primary">{value}</dd>
  </div>
);

const isShown = (item, listing) => typeof item.visibleWhen !== 'function' || item.visibleWhen(listing);

/** Specs of one listing: every group under its own heading, with only the values the seller filled in. */
const GenericListingDetails = ({ listing }) => {
  const { t } = useTranslation();
  const { enums } = useEnums();
  const schema = getListingConfig(listing?.type)?.detailsSchema;
  if (!schema) return null;

  const hasAttributes = Object.keys(listing?.attributes || {}).length > 0;
  const sections = schema.sections ?? [{ id: 'details', label: 'Genel', fields: schema.fields ?? [] }];

  const toRows = (fields = []) =>
    fields
      .filter((field) => isShown(field, listing))
      .map((field) => {
        const raw = field.key ? getValueByPath(listing, field.key) : undefined;
        const value =
          typeof field.format === 'function' ? field.format(listing, raw) : toDisplayText(raw, enums, field.enumKey);
        return { key: field.key || field.label, label: field.label, value };
      })
      .filter((row) => row.value != null && row.value !== '');

  const groups = sections
    .filter((section) => isShown(section, listing))
    .map((section) => {
      if (section.kind === 'component') {
        const SectionContent = section.component;
        return SectionContent ? { section, content: <SectionContent listing={listing} /> } : null;
      }
      if (section.kind === 'attributes') {
        return hasAttributes
          ? {
              section,
              content: (
                <ListingAttributeDetails
                  section={section}
                  listing={listing}
                  renderRow={(row) => <DetailRow key={row.key} label={row.label} value={row.value} />}
                />
              ),
            }
          : null;
      }
      const rows = toRows(section.fields);
      return rows.length > 0
        ? {
            section,
            content: (
              <dl className={DETAIL_LIST}>
                {rows.map(({ key, label, value }) => (
                  <DetailRow key={key} label={label} value={value} />
                ))}
              </dl>
            ),
          }
        : null;
    })
    .filter(Boolean);

  if (groups.length === 0) {
    return <p className="text-sm text-text-muted">{t('no_features_specified', 'Belirtilmiş özellik bulunmuyor.')}</p>;
  }

  return (
    <div className="space-y-8">
      {groups.map(({ section, content }) => (
        <div key={section.id}>
          {groups.length > 1 && (
            <h3 className="mb-1 text-base font-semibold text-text-primary">{detailLabel(section.label)}</h3>
          )}
          {content}
        </div>
      ))}
    </div>
  );
};

export default GenericListingDetails;
