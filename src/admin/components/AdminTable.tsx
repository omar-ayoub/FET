interface Column<T> {
  key: string;
  header: string;
  render: (item: T) => React.ReactNode;
  sortable?: boolean;
  width?: string;
}

interface AdminTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyField: string;
  onRowClick?: (item: T) => void;
  emptyMessage?: string;
  loading?: boolean;
}

export function AdminTable<T extends Record<string, any>>({
  columns,
  data,
  keyField,
  onRowClick,
  emptyMessage = 'No data found',
  loading = false,
}: AdminTableProps<T>) {
  if (loading) {
    return (
      <div className="rounded-xl border border-border-default bg-surface-elevated overflow-hidden">
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="rounded-xl border border-border-default bg-surface-elevated overflow-hidden">
        <div className="flex items-center justify-center py-16 text-content-secondary text-sm">
          {emptyMessage}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border-default bg-surface-elevated overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border-default bg-surface-secondary">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`text-start px-4 py-3 text-xs font-medium text-content-secondary uppercase tracking-wider ${col.width || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-default">
            {data.map((item) => (
              <tr
                key={item[keyField]}
                onClick={() => onRowClick?.(item)}
                className={`transition-ui ${
                  onRowClick
                    ? 'cursor-pointer hover:bg-surface-secondary'
                    : ''
                }`}
              >
                {columns.map((col) => (
                  <td key={col.key} className="px-4 py-3 text-sm text-content-primary">
                    {col.render(item)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
