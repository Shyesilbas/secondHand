import { useTranslation } from 'react-i18next';
import { FormSection, LockedFacts } from '../../../common/components/forms/FormPrimitives.jsx';
import { formText } from '../../config/listingFormCopy.js';
import { detailSectionId, fieldFact, isLockedByCatalog, isVisible } from '../../utils/formFields.js';
import ListingAttributeSection from '../attributes/ListingAttributeSection.jsx';
import ListingField from './ListingField.jsx';

const FieldsSection = ({ section, ctx, answeredFields }) => {
  const { t } = useTranslation();
  const shown = (section.fields || []).filter((field) => !answeredFields.has(field.name) && isVisible(field, ctx));
  const locked = shown
    .filter((field) => isLockedByCatalog(field, ctx))
    .map((field) => ({ field, fact: fieldFact(field, ctx, t) }))
    .filter((item) => item.fact);
  const lockedNames = new Set(locked.map((item) => item.field.name));
  const open = shown.filter((field) => !lockedNames.has(field.name));
  // Details that only make sense after a switch (a text field) stay next to it, below the grid.
  const isRow = (field) => field.type === 'toggle' || field.type === 'textarea';
  const inputs = open.filter((field) => !isRow(field));
  const rows = open.filter(isRow);
  if (!shown.length) return null;

  return (
    <FormSection
      id={detailSectionId(section)}
      title={formText(section.title)}
      description={formText(section.description)}
    >
      {locked.length > 0 && (
        <LockedFacts
          title={t('catalog_facts', 'Katalogdan geldi, değiştirilemez')}
          rows={locked.map((item) => item.fact)}
        />
      )}
      {inputs.length > 0 && (
        <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2">
          {inputs.map((field) => (
            <ListingField key={field.name} field={field} ctx={ctx} />
          ))}
        </div>
      )}
      {rows.length > 0 && (
        <div className="divide-y divide-border-light">
          {rows.map((field) => (
            <div key={field.name} className={field.type === 'textarea' ? 'py-4' : undefined}>
              <ListingField field={field} ctx={ctx} />
            </div>
          ))}
        </div>
      )}
    </FormSection>
  );
};

/** Sections of a `details` step. `answeredFields` are names answered on the category screen, which are not asked again. */
const ListingDetailSections = ({ step, ctx, answeredFields }) =>
  (step.sections || [])
    .filter((section) => isVisible(section, ctx))
    .map((section) => {
      const id = detailSectionId(section);
      if (section.kind === 'attributes') {
        return (
          <ListingAttributeSection
            key={id}
            id={id}
            section={section}
            ctx={ctx}
            title={formText(section.title)}
            description={formText(section.description)}
          />
        );
      }
      if (section.kind === 'component') {
        const SectionComponent = section.component;
        return (
          <FormSection key={id} id={id} title={formText(section.title)} description={formText(section.description)}>
            <SectionComponent ctx={ctx} section={section} />
          </FormSection>
        );
      }
      return <FieldsSection key={id} section={section} ctx={ctx} answeredFields={answeredFields} />;
    });

export default ListingDetailSections;
