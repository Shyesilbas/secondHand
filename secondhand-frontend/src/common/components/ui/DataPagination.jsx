import { useTranslation } from 'react-i18next';
import Pagination from './Pagination.jsx';
import { selectCompact } from '../forms/inputStyles.js';

/** List footer: the shown range, page numbers and the page size. */
const DataPagination = ({
  shouldShowPagination,
  currentPage,
  totalPages,
  startItem,
  endItem,
  totalItems,
  pageSize,
  pageSizeOptions,
  onPageChange,
  onPageSizeChange,
}) => {
  const { t } = useTranslation();
  if (!shouldShowPagination || totalPages <= 1) return null;
  return (
    <div className="mt-6 flex flex-col items-center gap-4 border-t border-border-light pt-6 md:flex-row md:justify-between">
      <p className="text-sm tabular-nums text-text-tertiary">
        {startItem}–{endItem} / {totalItems} {t('results')}
      </p>
      <Pagination page={currentPage} totalPages={totalPages} onPageChange={onPageChange} />
      <label className="flex items-center gap-2 text-sm text-text-tertiary">
        {t('per_page')}
        <select value={pageSize} onChange={(e) => onPageSizeChange(Number(e.target.value))} className={selectCompact}>
          {(pageSizeOptions ?? []).map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
};

export default DataPagination;
