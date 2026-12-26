import Pagination from '../../common/components/ui/Pagination.jsx';

// Table shell used by every admin list: white card, light header row, dividers, pagination below.
const AdminTable = ({ columns, children, page, totalPages, onPageChange }) => (
  <div className="overflow-hidden rounded-md border border-border-light bg-background-primary shadow-sm">
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border-light bg-background-secondary text-sm text-text-tertiary">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`whitespace-nowrap px-4 py-2.5 font-medium ${col.align === 'right' ? 'text-right' : ''}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-light">{children}</tbody>
      </table>
    </div>
    {totalPages > 1 && (
      <div className="border-t border-border-light px-4 py-3">
        <Pagination page={page} totalPages={totalPages} onPageChange={onPageChange} />
      </div>
    )}
  </div>
);

export const AdminCell = ({ children, align, className = '' }) => (
  <td className={`px-4 py-3 align-top ${align === 'right' ? 'text-right' : ''} ${className}`}>{children}</td>
);

export default AdminTable;
