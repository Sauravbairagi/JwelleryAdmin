"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  page: number;
  totalPages: number;
  total?: number;
  limit?: number;
  onPageChange: (page: number) => void;
}

export function Pagination({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
}: PaginationProps) {
  const safeTotalPages = Math.max(1, totalPages);
  const startItem =
    total && limit ? Math.min((page - 1) * limit + 1, total) : undefined;
  const endItem =
    total && limit ? Math.min(page * limit, total) : undefined;

  return (
    <div className="flex flex-col items-center justify-between gap-2.5 border-t border-[#141414]/8 px-4 py-3 text-xs text-[#6B655D] sm:flex-row sm:gap-3 sm:px-5 sm:py-3.5">
      <div>
        {startItem !== undefined && endItem !== undefined && total !== undefined ? (
          <span>
            Showing <strong className="font-medium text-[#141414]">{startItem}</strong>–
            <strong className="font-medium text-[#141414]">{endItem}</strong> of{" "}
            <strong className="font-medium text-[#141414]">{total}</strong> records
          </span>
        ) : (
          <span>
            Page <strong className="font-medium text-[#141414]">{page}</strong> of{" "}
            <strong className="font-medium text-[#141414]">{safeTotalPages}</strong>
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="inline-flex items-center gap-1 rounded-lg border border-[#141414]/12 bg-white px-2.5 py-1.5 font-medium text-[#141414] transition hover:border-[#B89758] hover:bg-[#FAF8F5] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </button>

        <span className="px-2.5 font-medium text-[#141414]">
          {page} / {safeTotalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          disabled={page >= safeTotalPages}
          className="inline-flex items-center gap-1 rounded-lg border border-[#141414]/12 bg-white px-2.5 py-1.5 font-medium text-[#141414] transition hover:border-[#B89758] hover:bg-[#FAF8F5] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
