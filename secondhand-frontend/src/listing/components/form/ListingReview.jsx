import { useTranslation } from 'react-i18next';
import { ImageIcon, MapPin } from 'lucide-react';
import { FormSection } from '../../../common/components/forms/FormPrimitives.jsx';
import { formatCurrency, parsePrice } from '../../../common/formatters.js';
import { formText } from '../../config/listingFormCopy.js';
import { fieldFact, isVisible } from '../../utils/formFields.js';
import ListingAttributeSummary from '../attributes/ListingAttributeSummary.jsx';

const Rows = ({ rows }) => (
  <dl className="divide-y divide-border-light">
    {rows.map((row) => (
      <div key={row.label} className="flex items-start justify-between gap-6 py-3 text-base">
        <dt className="text-text-secondary">{row.label}</dt>
        <dd className="min-w-0 break-words text-right font-semibold tabular-nums text-text-primary">{row.value}</dd>
      </div>
    ))}
  </dl>
);

/** Last step: everything the seller entered, each part with a link back to the step it came from. */
const ListingReview = ({ steps, ctx, showQuantity, onEdit }) => {
  const { t } = useTranslation();
  const { formData } = ctx;
  const place = [formData.district, formData.city].filter(Boolean).join(', ');
  const stepOf = (kind) => steps.find((step) => step.kind === kind)?.id;
  const editLink = (stepId) => (
    <button
      type="button"
      onClick={() => onEdit(stepId)}
      className="min-h-10 shrink-0 rounded text-sm font-semibold text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      {t('edit', 'Düzenle')}
    </button>
  );
  const answer = (value) => (value ? t('yes', 'Evet') : t('no', 'Hayır'));
  const saleRows = [
    showQuantity && formData.quantity ? { label: t('quantity', 'Miktar'), value: String(formData.quantity) } : null,
    { label: t('review_messages', 'Mesajlaşma açık'), value: answer(formData.canSendMessage) },
    { label: t('review_meetup', 'Elden teslim'), value: answer(formData.allowMeetup) },
  ].filter(Boolean);

  return (
    <>
      <FormSection>
        <div className="flex flex-col gap-6 sm:flex-row">
          <div className="flex aspect-square w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-background-tertiary sm:w-64">
            {formData.imageUrl ? (
              <img src={formData.imageUrl} alt={t('listing', 'İlan')} className="h-full w-full object-contain" />
            ) : (
              <span className="flex flex-col items-center gap-2 text-sm text-text-tertiary">
                <ImageIcon className="h-8 w-8" strokeWidth={1.5} aria-hidden />
                {t('preview_no_photo', 'Fotoğraf yok')}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-3xl font-bold tabular-nums tracking-tight text-text-primary">
              {formatCurrency(parsePrice(formData.price), formData.currency)}
            </p>
            <h2 className="mt-1 break-words text-xl font-bold text-text-primary">
              {formData.title || t('untitled_listing', 'İsimsiz İlan')}
            </h2>
            {place && (
              <p className="mt-2 flex items-center gap-1.5 text-sm text-text-secondary">
                <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
                {place}
              </p>
            )}
            <p className="mt-3 line-clamp-5 whitespace-pre-line break-words text-base text-text-secondary">
              {formData.description}
            </p>
            <div className="mt-1 flex flex-wrap gap-x-5">
              {editLink(stepOf('basics'))}
              <button
                type="button"
                onClick={() => onEdit(stepOf('mediaLocation'))}
                className="min-h-10 rounded text-sm font-semibold text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                {t('review_edit_photo_place', 'Fotoğraf ve konumu düzenle')}
              </button>
            </div>
          </div>
        </div>
      </FormSection>

      <FormSection title={t('message_and_delivery', 'Mesaj ve teslimat')} action={editLink(stepOf('basics'))}>
        <Rows rows={saleRows} />
      </FormSection>

      {steps
        .filter((step) => step.kind === 'details')
        .flatMap((step) =>
          (step.sections || [])
            .filter((section) => isVisible(section, ctx))
            .map((section) => {
              const key = section.id || section.title;
              const wrap = (rows) => (
                <FormSection key={key} title={formText(section.title)} action={editLink(step.id)}>
                  <Rows rows={rows} />
                </FormSection>
              );
              if (section.kind === 'attributes') {
                return (
                  <ListingAttributeSummary
                    key={key}
                    section={section}
                    ctx={ctx}
                    attributes={formData.attributes}
                    render={wrap}
                  />
                );
              }
              const rows = (section.fields || [])
                .filter((field) => isVisible(field, ctx))
                .map((field) => fieldFact(field, ctx, t))
                .filter(Boolean);
              return rows.length ? wrap(rows) : null;
            }),
        )}
    </>
  );
};

export default ListingReview;
