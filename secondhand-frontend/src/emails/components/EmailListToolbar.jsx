import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  CheckCheck,
  RefreshCw,
  Search,
  Trash2,
  X
} from 'lucide-react';
import { Button } from '../../common/components/ui/index.js';

const EmailListToolbar = ({
  embedded,
  onBack,
  searchTerm,
  onSearchChange,
  onClearSearch,
  onRefresh,
  isFetching,
  onMarkAllRead,
  disableMarkAllRead,
  isMarkingAllRead,
  onDeleteAll,
  disableDeleteAll
}) => {
  const { t } = useTranslation();
  const searchId = useId();

  return (
    <header className="shrink-0 pb-4 pt-2 sm:pt-3">
      <div className="flex items-center justify-between gap-3">
        {!embedded && (
          <Button variant="ghost" size="icon" onClick={onBack} aria-label={t('back', 'Geri')} className="shrink-0">
            <ArrowLeft className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          </Button>
        )}

        <div className="flex w-full items-center gap-1 sm:ml-auto sm:w-auto">
          <div className="relative mr-1 min-w-0 flex-1 sm:w-72 sm:flex-initial">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-text-tertiary"
              strokeWidth={1.5}
              aria-hidden
            />
            <input
              id={searchId}
              type="search"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label={t('search_mail', 'Posta ara')}
              placeholder={t('search_mail', 'Posta ara')}
              className="h-11 w-full rounded-full bg-background-tertiary pl-11 pr-10 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-border-focus [&::-webkit-search-cancel-button]:hidden"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={onClearSearch}
                className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-text-tertiary transition-colors duration-150 hover:bg-secondary-200 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                aria-label={t('clear_search', 'Aramayı temizle')}
              >
                <X className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              </button>
            )}
          </div>

          <Button
            variant="ghost"
            className="!w-10 !px-0"
            onClick={onRefresh}
            disabled={isFetching}
            title={t('refresh', 'Yenile')}
            aria-label={t('refresh', 'Yenile')}
          >
            <RefreshCw
              className={`h-5 w-5 ${isFetching ? 'animate-spin motion-reduce:animate-none' : ''}`}
              strokeWidth={1.5}
              aria-hidden
            />
          </Button>
          <Button
            variant="ghost"
            className="!w-10 !px-0"
            onClick={onMarkAllRead}
            disabled={disableMarkAllRead}
            title={t('mark_all_read', 'Tümünü okundu işaretle')}
            aria-label={t('mark_all_read', 'Tümünü okundu işaretle')}
          >
            <CheckCheck
              className={`h-5 w-5 ${isMarkingAllRead ? 'animate-pulse motion-reduce:animate-none' : ''}`}
              strokeWidth={1.5}
              aria-hidden
            />
          </Button>
          <Button
            variant="danger"
            className="!w-10 !px-0"
            onClick={onDeleteAll}
            disabled={disableDeleteAll}
            title={t('delete_all', 'Hepsini Sil')}
            aria-label={t('delete_all', 'Hepsini Sil')}
          >
            <Trash2 className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          </Button>
        </div>
      </div>
    </header>
  );
};

export default EmailListToolbar;
