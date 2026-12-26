import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import PageContainer from '../../common/components/layout/PageContainer.jsx';
import { Chip } from '../../common/components/forms/FormPrimitives.jsx';
import PageHeader from '../../common/components/ui/PageHeader.jsx';
import FormErrorNote from './form/FormErrorNote.jsx';

const scrollToSection = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/** Shell of an existing listing: the whole form on one page, `sections` (`{ id, label }`) to jump, actions in reach. */
const ListingEditor = ({ title, subtitle, sections, errors, onBack, aside, actions, children }) => {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-background-page">
      <PageContainer className="pt-8 sm:pt-10">
        <div className="flex items-start gap-4">
          <button
            type="button"
            onClick={onBack}
            aria-label={t('back', 'Geri')}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-background-tertiary text-text-primary transition-colors duration-150 hover:bg-secondary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          </button>
          <PageHeader title={title} subtitle={subtitle} />
        </div>

        <nav aria-label={t('form_sections', 'Form bölümleri')} className="mt-6 flex flex-wrap gap-2">
          {sections.map((section) => (
            <Chip key={section.id} selected={false} onClick={() => scrollToSection(section.id)}>
              {section.label}
            </Chip>
          ))}
        </nav>

        <div className="mt-9 grid grid-cols-1 gap-x-14 lg:grid-cols-12">
          <div className="min-w-0 space-y-9 pb-12 lg:col-span-8 lg:pb-20">{children}</div>
          <aside className="hidden lg:col-span-4 lg:block">
            <div className="sticky top-28">{aside}</div>
          </aside>
        </div>
      </PageContainer>

      <div className="sticky bottom-0 z-10 border-t border-border-light bg-background-page lg:hidden">
        <PageContainer className="py-3">
          <FormErrorNote errors={errors} className="mb-2.5" />
          <div className="flex flex-col gap-2 sm:flex-row-reverse">{actions}</div>
        </PageContainer>
      </div>
    </div>
  );
};

export default ListingEditor;
