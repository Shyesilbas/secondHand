import { useTranslation } from "react-i18next";
import { Search, SlidersHorizontal, X } from 'lucide-react';
import PageHeader from '../../common/components/ui/PageHeader.jsx';
import Button from '../../common/components/ui/Button.jsx';
import { formatNumber } from '../../common/utils/locale.js';

/**
 * Title, result count and page actions, then one toolbar row. `tools` are the filter chips and the sort control.
 * The search box is for My Listings only: on the browse page the header search does the same job.
 */
const ListingsNavigation = ({
    title,
    totalElements,
    showTotal = true,
    hasActiveFilters,
    onToggleFilterSidebar,
    engineSearch,
    showSearch = false,
    extraActions = null,
    tools = null,
    topSlot = null
}) => {
    const { t } = useTranslation();
    const { term = '', setTerm, clear, lookupError } = engineSearch || {};

    return (
        <div className="pb-6 pt-8">
            <PageHeader title={title} actions={extraActions} />
            <p className="mt-1 text-base tabular-nums text-text-tertiary" role="status">
                {showTotal ? t('listing_total', { defaultValue: '{{total}} ilan', total: formatNumber(totalElements) }) : null}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <Button variant="soft" onClick={onToggleFilterSidebar} className="lg:hidden">
                    <SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                    {t("filters", "Filtreler")}
                    {hasActiveFilters ? <span className="h-2 w-2 rounded-full bg-accent-teal" aria-hidden /> : null}
                </Button>
                {showSearch ? (
                    <div className="relative min-w-0 basis-full sm:max-w-md sm:flex-1 sm:basis-0">
                        <Search className="pointer-events-none absolute left-3.5 top-2.5 h-5 w-5 text-text-tertiary" strokeWidth={1.5} aria-hidden />
                        <input
                            type="text"
                            value={term}
                            onChange={e => setTerm?.(e.target.value)}
                            placeholder={t("search_by_title_or_listing_number")}
                            aria-label={t("search_by_title_or_listing_number")}
                            className="block h-10 w-full rounded-full border border-transparent bg-background-tertiary pl-11 pr-11 text-sm text-text-primary placeholder:text-text-muted transition-colors focus:border-border-focus focus:bg-background-primary focus:outline-none focus:ring-2 focus:ring-border-focus"
                        />
                        {term ? (
                            <button type="button" aria-label={t("clear")} onClick={() => clear?.()} className="absolute right-0 top-0 flex h-10 w-10 items-center justify-center rounded-full text-text-tertiary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus">
                                <X className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                            </button>
                        ) : null}
                    </div>
                ) : null}
                {tools}
            </div>

            {lookupError ? <p className="mt-2 text-sm text-status-error-text" role="alert">{lookupError}</p> : null}
            {topSlot ? <div className="mt-4">{topSlot}</div> : null}
        </div>
    );
};
export default ListingsNavigation;
