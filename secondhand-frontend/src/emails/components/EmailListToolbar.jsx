import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, CheckCheck, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { IconButton } from '../../common/components/ui/index.js';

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
  disableDeleteAll,
}) => {
  const { t } = useTranslation();
  const searchId = useId();

  return (
    <header className="shrink-0 pb-4 pt-2 sm:pt-3">
      <div className="flex items-center justify-between gap-3">
        {!embedded && <IconButton icon={ArrowLeft} label={t('back', 'Geri')} size="sm" onClick={onBack} />}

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
              <IconButton
                icon={X}
                variant="onFill"
                label={t('clear_search', 'Aramayı temizle')}
                size="sm"
                onClick={onClearSearch}
                className="absolute right-1.5 top-1/2 -translate-y-1/2"
              />
            )}
          </div>

          <IconButton
            icon={RefreshCw}
            iconClassName={isFetching ? 'animate-spin motion-reduce:animate-none' : ''}
            label={t('refresh', 'Yenile')}
            onClick={onRefresh}
            disabled={isFetching}
            title={t('refresh', 'Yenile')}
          />
          <IconButton
            icon={CheckCheck}
            iconClassName={isMarkingAllRead ? 'animate-pulse motion-reduce:animate-none' : ''}
            label={t('mark_all_read', 'Tümünü okundu işaretle')}
            onClick={onMarkAllRead}
            disabled={disableMarkAllRead}
            title={t('mark_all_read', 'Tümünü okundu işaretle')}
          />
          <IconButton
            icon={Trash2}
            label={t('delete_all', 'Hepsini Sil')}
            variant="danger"
            onClick={onDeleteAll}
            disabled={disableDeleteAll}
            title={t('delete_all', 'Hepsini Sil')}
          />
        </div>
      </div>
    </header>
  );
};

export default EmailListToolbar;
