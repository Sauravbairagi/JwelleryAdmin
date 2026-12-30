import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { EmptyState } from "./EmptyState";
import { Pagination } from "./Pagination";
import { ApiErrorState } from "./ApiErrorState";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  className?: string;
  headerClassName?: string;
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T, index: number) => string;
  loading?: boolean;
  skeletonRows?: number;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  pagination?: {
    page: number;
    totalPages: number;
    total?: number;
    limit?: number;
    onPageChange: (page: number) => void;
  };
  onRowClick?: (row: T) => void;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading = false,
  skeletonRows = 6,
  error,
  onRetry,
  emptyTitle = "No records found",
  emptyDescription = "Adjust your filters or add a new record to get started.",
  emptyAction,
  pagination,
  onRowClick,
  className,
}: DataTableProps<T>) {
  if (error) {
    return <ApiErrorState message={error} onRetry={onRetry} />;
  }

  const primaryCol = columns[0];
  const actionCol = columns.find(
    (col) => col.key === "action" || col.key === "actions"
  );
  const metaCols = columns.slice(1).filter((col) => col !== actionCol);

  return (
    <div className={cn("aurelia-card overflow-hidden rounded-2xl", className)}>
      {/* Mobile Card View (< md) */}
      <div className="divide-y divide-[#141414]/8 md:hidden">
        {loading ? (
          Array.from({ length: Math.min(skeletonRows, 4) }).map((_, idx) => (
            <div key={`m-skeleton-${idx}`} className="space-y-3 p-4">
              <div className="skeleton h-5 w-3/4 rounded-md" />
              <div className="grid grid-cols-2 gap-3">
                <div className="skeleton h-4 w-full rounded-md" />
                <div className="skeleton h-4 w-full rounded-md" />
              </div>
              <div className="skeleton h-8 w-1/2 rounded-md" />
            </div>
          ))
        ) : data.length === 0 ? (
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
            action={emptyAction}
          />
        ) : (
          data.map((row, idx) => (
            <div
              key={rowKey(row, idx)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn(
                "space-y-3 p-4 transition-colors hover:bg-[#FAF8F5]/60",
                onRowClick && "cursor-pointer"
              )}
            >
              {primaryCol && (
                <div className="min-w-0 text-sm text-[#141414]">
                  {primaryCol.render(row)}
                </div>
              )}

              {metaCols.length > 0 && (
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-[#141414]/6 pt-3">
                  {metaCols.map((col) => (
                    <div
                      key={col.key}
                      className={cn(
                        "min-w-0",
                        col.key === "reason" ||
                          col.key === "subject" ||
                          col.key === "comment" ||
                          col.key === "validity"
                          ? "col-span-2"
                          : ""
                      )}
                    >
                      <dt className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[#6B655D]">
                        {col.header}
                      </dt>
                      <dd className="min-w-0 break-words text-xs text-[#141414]">
                        {col.render(row)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              {actionCol && (
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#141414]/6 pt-3">
                  {actionCol.render(row)}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Tablet & Desktop Table View (>= md) */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[#141414]/8 bg-[#FAF8F5]/80">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    "whitespace-nowrap px-3 py-3 text-[11px] font-semibold uppercase tracking-[0.09em] text-[#6B655D] xl:px-4 xl:py-3.5",
                    col.headerClassName
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#141414]/6">
            {loading ? (
              Array.from({ length: skeletonRows }).map((_, idx) => (
                <tr key={`skeleton-${idx}`}>
                  {columns.map((col) => (
                    <td key={col.key} className="px-3 py-3.5 xl:px-4 xl:py-4">
                      <div className="skeleton h-4 w-full max-w-[160px] rounded-md" />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="p-0">
                  <EmptyState
                    title={emptyTitle}
                    description={emptyDescription}
                    action={emptyAction}
                  />
                </td>
              </tr>
            ) : (
              data.map((row, idx) => (
                <tr
                  key={rowKey(row, idx)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    "transition-colors hover:bg-[#FAF8F5]/75",
                    onRowClick && "cursor-pointer"
                  )}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "px-3 py-3 text-sm text-[#141414] xl:px-4 xl:py-3.5",
                        col.className
                      )}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!loading && data.length > 0 && pagination && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pagination.limit}
          onPageChange={pagination.onPageChange}
        />
      )}
    </div>
  );
}
